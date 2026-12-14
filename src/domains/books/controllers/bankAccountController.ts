import { previewBankValuation, postBankValuation, reverseBankValuation } from '../services/BankCurrencyValuation';
import { CurrencyService } from '../services/currencyService';
import { bankingAccess } from './bankingAccess';
import { saveBankAccount, removeUnusedBankAccount } from '../services/BankAccountService';
import { importStatementLines } from '../services/BankReconciliationService';
import { Request, Response } from 'express';
import BankAccount, { IBankAccount } from '../models/BankAccount';
import { BankStatementLine } from '../models/BankStatementLine';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { LedgerService } from '../services/ledgerService';
import mongoose from 'mongoose';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { getPagination, paginationMeta } from '../../../core/http/apiResponse';

const getOrgId = (req: any): string => {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  return orgId;
};

export const getBankAccounts = async (req: Request, res: Response) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_accounts', 'view');
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [accounts, total] = await Promise.all([
      BankAccount.find({ orgId }).sort({ isPrimary: -1, createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      BankAccount.countDocuments({ orgId })
    ]);

    // Enrich with unreconciled count and last statement date
    const enriched = await Promise.all(
      accounts.map(async (acc) => {
        const unreconciledCount = await BankStatementLine.countDocuments({
          orgId,
          bankAccountId: acc._id,
          reconciliationStatus: 'Unreconciled'
        });
        const lastStatement = await BankStatementLine.findOne({
          orgId,
          bankAccountId: acc._id
        }).sort({ date: -1 }).lean();

        return {
          ...acc,
          unreconciledCount,
          lastStatementDate: lastStatement?.date || null
        };
      })
    );

    res.json({ success: true, data: enriched, meta: paginationMeta(page, limit, total) });
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Error fetching bank accounts' });
  }
};

export const getBankAccountById = async (req: Request, res: Response) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_accounts', 'view');
    const { id } = req.params;
    const account = await BankAccount.findOne({ _id: id, orgId }).lean();
    if (!account) return res.status(404).json({ message: 'Bank account not found' });

    const recentLines = await BankStatementLine.find({
      orgId,
      bankAccountId: id
    }).sort({ date: -1 }).limit(50).lean();

    const unreconciledCount = await BankStatementLine.countDocuments({
      orgId,
      bankAccountId: id,
      reconciliationStatus: 'Unreconciled'
    });

    res.json({
      ...account,
      recentLines,
      unreconciledCount
    });
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Error fetching bank account' });
  }
};

export const createBankAccount = async (req: Request, res: Response) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_accounts', 'create');
    res.status(201).json(await saveBankAccount(orgId, undefined, req.body || {}));
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const updateBankAccount = async (req: Request, res: Response) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_accounts', 'edit');
    res.json(await saveBankAccount(orgId, String(req.params.id), req.body || {}));
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const deleteBankAccount = async (req: Request, res: Response) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_accounts', 'delete');
    await removeUnusedBankAccount(orgId, String(req.params.id));
    res.json({ success: true });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const importBankStatement = async (req: Request, res: Response) => {
  try {
    const { orgId, actor } = await bankingAccess(req, 'banking_accounts', 'edit');
    const result = await importStatementLines(orgId, String(req.body.bankAccountId), req.body.statements, req.body.requestId, actor);
    res.status(201).json({ success: true, ...result });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const getBankFeedSummary = async (req: Request, res: Response) => {
  try {
    const { orgId, capabilities } = await bankingAccess(req, 'banking_accounts', 'view');
    const currency = await CurrencyService.getBaseCurrency(orgId);
    const accounts = await BankAccount.find({ orgId }).lean();
    const byCurrency: Record<string, { bankBalance: number; creditCardDebt: number }> = {};
    for (const account of accounts) {
      byCurrency[account.currency] ||= { bankBalance: 0, creditCardDebt: 0 };
      if (account.accountType === 'CreditCard') byCurrency[account.currency].creditCardDebt += account.currentBalance;
      else byCurrency[account.currency].bankBalance += account.currentBalance;
    }
    const base = byCurrency[currency] || { bankBalance: 0, creditCardDebt: 0 };
    res.json({ currency, totalBankBalance: base.bankBalance, totalCreditCardDebt: base.creditCardDebt,
      totalCashNet: base.bankBalance - base.creditCardDebt, byCurrency, capabilities, totalAccounts: accounts.length,
      totalUnreconciledCount: await BankStatementLine.countDocuments({ orgId, reconciliationStatus: 'Unreconciled' }) });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const getBankConfiguration = async (req: Request, res: Response) => {
  try {
    const { orgId, capabilities } = await bankingAccess(req, 'banking_accounts', 'configure');
    const linked = await BankAccount.find({ orgId }).select('chartOfAccountId').lean();
    const ledgerAccounts = await ChartOfAccount.find({ orgId, status: 'Active', accountType: { $in: ['Bank', 'Cash', 'Credit Card'] }, _id: { $nin: linked.map(bank => bank.chartOfAccountId).filter(Boolean) } }).select('accountName accountType currency').lean();
    res.json({ currency: await CurrencyService.getBaseCurrency(orgId), capabilities, ledgerAccounts });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const getBankTransactions = async (req: Request, res: Response) => {
  try {
    const { orgId } = await bankingAccess(req, 'banking_accounts', 'view');
    const banks = await BankAccount.find({ orgId, ...(req.query.bankAccountId ? { _id: req.query.bankAccountId } : {}) }).select('chartOfAccountId accountName currency').lean();
    const ids = banks.flatMap(bank => [bank.chartOfAccountId, String(bank.chartOfAccountId)]);
    const postings = await (await import('../models/LedgerEntry')).default.find({ orgId, 'lines.accountId': { $in: ids } }).sort({ date: -1, _id: -1 }).limit(200).lean();
    res.json({ success: true, data: postings.flatMap(posting => posting.lines.flatMap((line, index) => {
      const bank = banks.find(bank => String(bank.chartOfAccountId) === String(line.accountId));
      return bank ? [{ id: String(posting._id) + ':' + index, ledgerEntryId: posting._id, bankAccountId: bank._id, accountName: bank.accountName,
        date: posting.date, transactionType: posting.transactionType, transactionId: posting.transactionId, debit: line.debit, credit: line.credit,
        currency: posting.currency, nativeCurrency: line.nativeCurrency, nativeAmount: line.nativeAmount, bankCurrency: bank.currency, status: posting.status, reversalOfId: posting.reversalOfId }] : [];
    })) });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};

export const bankValuationHandler = async (req: Request, res: Response) => {
  try { const { orgId, actor } = await bankingAccess(req, 'banking_accounts', req.method === 'GET' ? 'view' : 'approve');
    const data = req.method === 'GET' ? await previewBankValuation(orgId, String(req.params.id), new Date(String(req.query.date || new Date().toISOString().slice(0, 10)))) : req.params.valuationId ? await reverseBankValuation(orgId, String(req.params.valuationId), actor, req.body.reason) : await postBankValuation(orgId, String(req.params.id), actor, req.body);
    res.json({ success: true, data });
  } catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};
