import { Request, Response } from 'express';
import { InterCompanyTransaction } from '../models/InterCompanyTransaction';
import { Journal } from '../models/Journal';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { LedgerService } from '../services/ledgerService';
import mongoose from 'mongoose';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { CurrencyService } from '../services/currencyService';
import { resolveManualJournalAccounts } from '../services/manualJournalAccounts';
import { requestContext } from '../../../context';

const getOrgId = (req: any): string => {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  return orgId;
};

export const getTransactions = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const transactions = await InterCompanyTransaction.find({
      $or: [{ fromOrgId: orgId }, { toOrgId: orgId }]
    }).sort({ transactionDate: -1 }).lean();

    // Only the receiving company can approve; the server decides this so the page does not have to guess.
    res.json(transactions.map(item => ({ ...item, canApprove: item.status === 'Pending' && item.toOrgId === orgId })));
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const fail = (message: string, statusCode = 400) => Object.assign(new Error(message), { statusCode });

export const createTransaction = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const { toOrgId, fromAccountId, toAccountId, amount, transactionDate, description } = req.body || {};
    const value = Number(amount), date = new Date(transactionDate);
    if (!mongoose.isValidObjectId(toOrgId) || String(toOrgId) === orgId) throw fail('Choose a different receiving organization');
    if (!Number.isFinite(value) || value <= 0 || Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) throw fail('Enter a positive amount with at most two decimals');
    if (!Number.isFinite(+date)) throw fail('Enter a valid transaction date');
    const currency = await CurrencyService.getBaseCurrency(orgId);
    if (req.body.currency && String(req.body.currency).toUpperCase() !== currency) throw fail('Record inter-company transfers in the company base currency ' + currency);
    const source = [{ account: String(fromAccountId || '') }];
    await resolveManualJournalAccounts(orgId, source);

    const transaction = new InterCompanyTransaction({
      toOrgId: String(toOrgId), fromAccountId: source[0].account, toAccountId, amount: value, currency,
      transactionDate: date, description,
      fromOrgId: orgId, status: 'Pending'
    });
    await transaction.save();
    res.status(201).json(transaction);
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

/** Runs tenant-filtered accounting work for one side of the transfer. */
function inOrganization<T>(orgId: string, userId: string, work: () => Promise<T>) {
  return requestContext.run({ orgId, userId, isAdmin: true }, work);
}

async function clearingAccount(orgId: string, kind: 'receivable' | 'payable', currency: string, session: mongoose.ClientSession) {
  const receivable = kind === 'receivable';
  const existing = await ChartOfAccount.findOne({
    orgId, status: 'Active',
    accountName: { $regex: receivable ? /Due From.*Affiliate|Intercompany Receivable/i : /Due To.*Parent|Due To.*Affiliate|Intercompany Payable/i }
  }).session(session);
  if (existing) return String(existing._id);
  const account = await new ChartOfAccount({
    orgId, currency, status: 'Active',
    accountName: receivable ? 'Due From Affiliate / Subsidiary' : 'Due To Parent / Affiliate',
    accountCode: receivable ? 'IC-REC-001' : 'IC-PAY-001',
    accountType: receivable ? 'Other Current Asset' : 'Other Current Liability'
  }).save({ session });
  return String(account._id);
}

async function postSide(orgId: string, prefix: string, transaction: any, notes: string,
  lines: { account: string; debits: number; credits: number; description: string }[], session: mongoose.ClientSession) {
  const journal = await new Journal({
    orgId, date: transaction.transactionDate, journalNumber: `${prefix}-${transaction._id}`, notes,
    reportingMethod: 'accrual', currency: transaction.currency, subTotal: transaction.amount, total: transaction.amount,
    status: 'Published', approvalStatus: 'Approved', lineItems: lines
  }).save({ session });
  await LedgerService.postTransaction(orgId, String(journal._id), 'Manual Journal', transaction.transactionDate,
    lines.map(line => ({ accountId: line.account, debit: line.debits, credit: line.credits })), { session });
  return String(journal._id);
}

/**
 * The originating company consents by creating the transfer; the receiving company consents by approving it.
 * Both journals and both ledger postings commit together or not at all.
 */
export const approveTransaction = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = String((req as any).user?._id || '');
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) throw fail('Transaction not found', 404);
    const result = await mongoose.connection.transaction(async session => {
      const transaction = await InterCompanyTransaction.findOne({ _id: id, $or: [{ fromOrgId: orgId }, { toOrgId: orgId }] }).session(session);
      if (!transaction) throw fail('Transaction not found', 404);
      if (transaction.toOrgId !== orgId) throw fail('The receiving organization must approve this transfer', 403);
      if (transaction.status !== 'Pending') throw fail('Only Pending transactions can be approved', 409);
      const { fromOrgId, toOrgId, amount, currency, description } = transaction;
      const label = description || 'Intercompany Transfer';

      transaction.fromJournalId = await inOrganization(fromOrgId, userId, async () => {
        if (await CurrencyService.getBaseCurrency(fromOrgId) !== currency) throw fail('The transfer currency must match the originating company base currency', 409);
        const dueFrom = await clearingAccount(fromOrgId, 'receivable', currency, session);
        return postSide(fromOrgId, 'ICT-OUT', transaction, `Inter-Company Transfer Out: ${label} to ${toOrgId}`, [
          { account: dueFrom, debits: amount, credits: 0, description: `Intercompany Receivable from ${toOrgId}` },
          { account: transaction.fromAccountId, debits: 0, credits: amount, description: `Transfer Out to ${toOrgId}` }
        ], session);
      });
      transaction.toJournalId = await inOrganization(toOrgId, userId, async () => {
        if (await CurrencyService.getBaseCurrency(toOrgId) !== currency) throw fail('The transfer currency must match the receiving company base currency', 409);
        const dueTo = await clearingAccount(toOrgId, 'payable', currency, session);
        return postSide(toOrgId, 'ICT-IN', transaction, `Inter-Company Transfer In: ${label} from ${fromOrgId}`, [
          { account: transaction.toAccountId, debits: amount, credits: 0, description: `Transfer In from ${fromOrgId}` },
          { account: dueTo, debits: 0, credits: amount, description: `Intercompany Payable to ${fromOrgId}` }
        ], session);
      });
      transaction.status = 'Posted';
      return transaction.save({ session });
    });
    res.json(result);
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const getConsolidatedEliminations = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const { counterpartyOrgId } = req.query;

    const filter: any = { status: 'Posted' };
    if (counterpartyOrgId) {
      filter.$or = [
        { fromOrgId: orgId, toOrgId: counterpartyOrgId },
        { fromOrgId: counterpartyOrgId, toOrgId: orgId }
      ];
    } else {
      filter.$or = [{ fromOrgId: orgId }, { toOrgId: orgId }];
    }

    const transactions = await InterCompanyTransaction.find(filter).lean();

    let totalDueFrom = 0;
    let totalDueTo = 0;

    const items = transactions.map(t => {
      const isSender = t.fromOrgId === orgId;
      if (isSender) {
        totalDueFrom += t.amount;
      } else {
        totalDueTo += t.amount;
      }

      return {
        _id: t._id,
        date: t.transactionDate,
        fromOrgId: t.fromOrgId,
        toOrgId: t.toOrgId,
        amount: t.amount,
        currency: t.currency,
        description: t.description,
        status: t.status,
        nature: isSender ? 'Intercompany Receivable' : 'Intercompany Payable',
        eliminationDebit: isSender ? 0 : t.amount,
        eliminationCredit: isSender ? t.amount : 0
      };
    });

    // In a fully reconciled intercompany environment, Net Elimination Variance = 0
    const netEliminationVariance = totalDueFrom - totalDueTo;

    res.json({
      reportingEntity: orgId,
      counterparty: counterpartyOrgId || 'All Group Entities',
      grossDueFrom: totalDueFrom,
      grossDueTo: totalDueTo,
      eliminationAdjustment: Math.min(totalDueFrom, totalDueTo),
      netEliminationVariance,
      isBalanced: Math.abs(netEliminationVariance) < 0.01,
      transactions: items
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
