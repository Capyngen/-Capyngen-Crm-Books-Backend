import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import OrganizationSettings from '../models/OrganizationSettings';
import ExchangeRate from '../models/ExchangeRate';
import CurrencyAdjustment from '../models/CurrencyAdjustment';
import Invoice from '../../billing/models/Invoice';
import Bill from '../../inventory/models/Bill';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { LedgerService } from './ledgerService';
import { lockAccountingState } from './accountingState';
import { validateTransactionLock } from './transactionLockService';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { requestContext } from '../../../context';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
const money = (value: number) => Math.round(value * 100) / 100;
type Position = { _id: string; docType: 'Invoice' | 'Bill'; docNumber: string; currency: string;
  foreignBalance: number; bookingRate: number; currentBaseValue: number; revaluedBaseValue: number; unrealizedGainLoss: number;
  originalTotal: number; contactId: string; sourceUpdatedAt: Date };

export class CurrencyService {
  static async getBaseCurrency(orgId: string) {
    const settings = await OrganizationSettings.findOne({ orgId }).lean();
    if (!settings?.baseCurrency || !/^[A-Z]{3}$/.test(settings.baseCurrency)) throw fail('Configure the company base currency before revaluation');
    return settings.baseCurrency as string;
  }

  static async getExchangeRate(orgId: string, currency: string, date: Date) {
    if (currency === await this.getBaseCurrency(orgId)) return 1;
    const rate = await ExchangeRate.findOne({ orgId, currency, effectiveDate: { $lte: date } }).sort({ effectiveDate: -1, _id: -1 }).lean();
    if (!rate || !Number.isFinite(rate.rate) || rate.rate <= 0) throw fail('Record an exchange rate for the selected currency and date');
    return rate.rate as number;
  }

  static async positions(orgId: string, currency: string, date: Date, rate?: number, session?: ClientSession) {
    const base = await this.getBaseCurrency(orgId);
    if (!/^[A-Z]{3}$/.test(currency) || currency === base || !Number.isFinite(+date) ||
      (rate !== undefined && (!Number.isFinite(rate) || rate <= 0))) throw fail('Select a foreign currency, valid adjustment date and positive rate');
    const cutoff = new Date(date); cutoff.setUTCHours(23, 59, 59, 999);
    const invoices = await Invoice.find({ ...buildTenantFilter(orgId), currency, invoiceDate: { $lte: cutoff },
      status: { $in: ['Open', 'Sent', 'Viewed', 'PartiallyPaid', 'Overdue'] } }).session(session ?? null);
    const bills = await Bill.find({ ...buildTenantFilter(orgId), currency, billDate: { $lte: cutoff },
      status: { $in: ['Open', 'Partially Paid'] } }).session(session ?? null);
    const positions: Position[] = [];
    for (const document of [...invoices, ...bills]) {
      const invoice = document instanceof Invoice;
      const balance = document.get('balanceDue');
      const total = document.get(invoice ? 'total' : 'totalAmount');
      if (!Number.isFinite(balance) || balance < 0 || !Number.isFinite(total) || balance > total) throw fail('Reconcile the outstanding balance of each foreign-currency source');
      if (!balance) continue;
      const bookingRate = Number(document.get('exchangeRate'));
      if (!Number.isFinite(bookingRate) || bookingRate <= 0) throw fail('Record the original booking rate on each foreign-currency source');
      if (document.get('updatedAt') && new Date(document.get('updatedAt')) > cutoff) throw fail('Source balances changed after this date. Reconcile historical settlements before backdated revaluation');
      const id = String(document._id);
      const previous = await CurrencyAdjustment.findOne({ orgId, adjustedCurrency: currency, status: { $ne: 'Reversed' }, 'details.transactionId': id })
        .sort({ adjustmentDate: -1, _id: -1 }).session(session ?? null).lean();
      if (previous && new Date(previous.adjustmentDate) > cutoff) throw fail('A later currency adjustment already exists for this source');
      if (previous && !await LedgerEntry.exists({ orgId, transactionId: String(previous._id), transactionType: 'CurrencyAdjustment' }).session(session ?? null)) {
        throw fail('Reconcile the previous currency adjustment ledger before running another revaluation');
      }
      const priorRate = previous ? Number(previous.newExchangeRate) : bookingRate;
      const current = money(balance * priorRate);
      const next = rate === undefined ? current : money(balance * rate);
      if (![current, next].every(value => Number.isSafeInteger(Math.round(value * 100)))) throw fail('The converted amount exceeds the supported accounting range');
      positions.push({ sourceUpdatedAt: document.get('updatedAt'), _id: id, docType: invoice ? 'Invoice' : 'Bill', docNumber: document.get(invoice ? 'invoiceNumber' : 'billNumber'),
        currency, foreignBalance: balance, bookingRate, currentBaseValue: current, revaluedBaseValue: next,
        unrealizedGainLoss: money(invoice ? next - current : current - next), originalTotal: document.get(invoice ? 'total' : 'totalAmount'),
        contactId: String(document.get(invoice ? 'customer' : 'vendorId')) });
    }
    return positions;
  }

  static async getInvoiceCurrentBaseBalance(invoiceId: string, orgId = requestContext.getStore()?.orgId) {
    if (!orgId) throw fail('Organization context is required');
    const invoice = await Invoice.findOne(scopedIdFilter(invoiceId, orgId));
    if (!invoice) throw fail('Invoice not found in this workspace');
    if (!invoice.currency || invoice.currency === await this.getBaseCurrency(orgId)) return invoice.balanceDue;
    return (await this.positions(orgId, invoice.currency, new Date())).find(row => row._id === invoiceId)?.currentBaseValue || 0;
  }

  static async reverseCurrencyAdjustment(orgId: string, id: string, reason: string, actorId: string) {
    if (!mongoose.isValidObjectId(id) || !reason.trim() || reason.trim().length > 500) throw fail('Select an adjustment and provide a reversal reason of at most 500 characters');
    return mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const adjustment = await CurrencyAdjustment.findOne({ _id: id, orgId }).session(session);
      if (!adjustment) throw fail('Currency adjustment not found in this workspace');
      if (adjustment.status === 'Reversed') return adjustment;
      const date = new Date();
      if (new Date(adjustment.adjustmentDate) > date) throw fail('A future-dated adjustment cannot be reversed before its posting date');
      await validateTransactionLock(orgId, 'Accountant', date);
      const originals = await LedgerEntry.find({ orgId, transactionId: id, transactionType: 'CurrencyAdjustment', status: 'Posted' }).session(session);
      if (originals.length !== 1) throw fail('Reconcile the original currency adjustment ledger before reversal');
      const original = originals[0];
      for (const detail of adjustment.details) {
        const latest = await CurrencyAdjustment.findOne({ orgId, status: { $ne: 'Reversed' }, 'details.transactionId': detail.transactionId })
          .sort({ adjustmentDate: -1, _id: -1 }).session(session);
        if (!latest || String(latest._id) !== id) throw fail('Reverse later currency adjustments for these sources first');
        const model: mongoose.Model<any> = detail.transactionType === 'Invoice' ? Invoice : Bill;
        const source = await model.findOne(scopedIdFilter(detail.transactionId, orgId)).session(session);
        if (!source || source.currency !== adjustment.adjustedCurrency || Number(source.balanceDue) !== detail.foreignBalance ||
          !detail.sourceUpdatedAt || +new Date(source.updatedAt) !== +new Date(detail.sourceUpdatedAt)) {
          throw fail('The source changed after revaluation. Reconcile its settlements before reversal');
        }
        await model.updateOne(scopedIdFilter(detail.transactionId, orgId), { $inc: { currencyRevision: 1 } }, { session, timestamps: false });
      }
      const reversal = await LedgerService.postTransaction(orgId, id + '_REVERSAL', 'CurrencyAdjustmentReversal', date,
        original.lines.map(line => ({ accountId: String(line.accountId), debit: line.credit, credit: line.debit, contactId: line.contactId ? String(line.contactId) : undefined,
          branchId: line.branchId ? String(line.branchId) : undefined, projectId: line.projectId ? String(line.projectId) : undefined, reportingTagIds: line.reportingTagIds?.map(String), description: line.description })),
        { session, currency: original.currency, reversalOfId: original._id as mongoose.Types.ObjectId });
      adjustment.set({ status: 'Reversed', reversedAt: date, reversedBy: actorId, reversalReason: reason.trim(), reversalLedgerId: reversal._id });
      return adjustment.save({ session });
    });
  }

  static async runCurrencyAdjustment(orgId: string, currency: string, date: Date, rate: number, notes = '') {
    return mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      await validateTransactionLock(orgId, 'Accountant', date);
      const positions = await this.positions(orgId, currency, date, rate, session);
      const changed = positions.filter(row => row.unrealizedGainLoss !== 0);
      if (!changed.length) throw fail('No outstanding foreign balances require adjustment at this rate');
      const lines: { accountId: string; debit?: number; credit?: number; contactId?: string }[] = [];
      const gainId = new mongoose.Types.ObjectId(createHash('sha256').update(orgId + ':unrealized-exchange').digest('hex').slice(0, 24));
      const gainAccounts = await ChartOfAccount.find({ orgId, accountName: 'Unrealized Exchange Gain/Loss' }).limit(2).session(session);
      if (gainAccounts.length > 1) throw fail('Resolve duplicate unrealized exchange accounts before revaluation');
      const gain = gainAccounts[0] ||
        await ChartOfAccount.findOneAndUpdate({ _id: gainId, orgId }, { $setOnInsert: { orgId, accountName: 'Unrealized Exchange Gain/Loss',
          accountType: 'Other Income', status: 'Active', isSystemAccount: true } }, { session, upsert: true, returnDocument: 'after' });
      if (!gain || gain.status !== 'Active') throw fail('Configure an active unrealized exchange account');
      if (!['Other Income', 'Other Expense', 'Income', 'Expense'].includes(gain.accountType)) throw fail('Configure an income or expense account for unrealized exchange differences');
      for (const row of changed) {
        const model: mongoose.Model<any> = row.docType === 'Invoice' ? Invoice : Bill;
        await model.updateOne(scopedIdFilter(row._id, orgId), { $inc: { currencyRevision: 1 } }, { session, timestamps: false });
        const original = await LedgerEntry.find({ orgId, transactionId: row._id, transactionType: row.docType, status: 'Posted' }).session(session);
        if (original.length !== 1) throw fail('Reconcile the original base-currency ledger posting for ' + row.docNumber);
        if (original[0].currency !== await this.getBaseCurrency(orgId)) throw fail('The original ledger currency differs from the company base currency');
        const control = original[0].lines.filter(line => String(line.contactId) === row.contactId &&
          Math.round((row.docType === 'Invoice' ? line.debit : line.credit) * 100) === Math.round(row.originalTotal * row.bookingRate * 100));
        if (control.length !== 1 || !mongoose.isValidObjectId(control[0].accountId)) throw fail('Reconcile the original receivable or payable base value for ' + row.docNumber);
        const account = await ChartOfAccount.findOne({ _id: control[0].accountId, orgId, status: 'Active',
          accountType: row.docType === 'Invoice' ? 'Accounts Receivable' : 'Accounts Payable' }).session(session);
        if (!account) throw fail('The source control account is unavailable');
        const delta = money(row.revaluedBaseValue - row.currentBaseValue);
        lines.push({ accountId: String(account._id), debit: row.docType === 'Invoice' ? Math.max(delta, 0) : Math.max(-delta, 0),
          credit: row.docType === 'Invoice' ? Math.max(-delta, 0) : Math.max(delta, 0), contactId: row.contactId });
        lines.push({ accountId: String(gain._id), debit: Math.max(-row.unrealizedGainLoss, 0), credit: Math.max(row.unrealizedGainLoss, 0) });
      }
      const adjustment = await new CurrencyAdjustment({ orgId, adjustmentDate: date, adjustedCurrency: currency, newExchangeRate: rate,
        baseCurrency: await this.getBaseCurrency(orgId),
        notes, totalGainOrLoss: money(changed.reduce((sum, row) => sum + row.unrealizedGainLoss, 0)),
        details: changed.map(row => ({ transactionId: row._id, transactionType: row.docType, foreignBalance: row.foreignBalance,
          sourceUpdatedAt: row.sourceUpdatedAt, oldBaseValue: row.currentBaseValue, newBaseValue: row.revaluedBaseValue, gainOrLoss: row.unrealizedGainLoss })) }).save({ session });
      await LedgerService.postTransaction(orgId, String(adjustment._id), 'CurrencyAdjustment', date, lines, { session, currency: await this.getBaseCurrency(orgId) });
      await new ExchangeRate({ orgId, currency, effectiveDate: date, rate }).save({ session });
      return adjustment;
    });
  }
}
