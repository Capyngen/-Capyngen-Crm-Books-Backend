import mongoose from 'mongoose';
import { validateTransactionLock } from './transactionLockService';
import LedgerEntry from '../models/LedgerEntry';
import { lockAccountingState } from './accountingState';
import { CurrencyService } from './currencyService';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { capturePostingTaxEvidence } from './PostingTaxEvidence';
import { applySourceTaxLedger } from './SourceTaxLedger';

export class LedgerService {
  static async postTransaction(
    orgId: string,
    transactionId: string,
    transactionType: string,
    date: Date,
    lines: { nativeAmount?: number, nativeCurrency?: string, releasedBankUnrealizedMinor?: number, accountId: string, debit?: number, credit?: number, contactId?: string, branchId?: string, projectId?: string, reportingTagIds?: string[], description?: string }[],
    options?: { taxSource?: mongoose.Document, branchId?: string, projectId?: string, reportingTagIds?: string[], session?: mongoose.ClientSession, currency?: string, reversalOfId?: mongoose.Types.ObjectId }
  ) {
    const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
    if (!orgId || !transactionId || !Number.isFinite(+date)) throw fail('A workspace, source transaction and valid posting date are required');
    const minor = (value: number | undefined) => {
      if (value === undefined) return 0;
      const amount = Math.round(value * 100);
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || !Number.isSafeInteger(amount) || Math.abs(value * 100 - amount) > 0.000001)
        throw fail('Ledger amounts must be nonnegative numbers with at most two decimal places');
      return amount;
    };
    for (const line of lines) { const native = (line as any).nativeAmount; if (native !== undefined && (typeof native !== 'number' || !Number.isFinite(native) || !Number.isSafeInteger(Math.round(native * 100)) || Math.abs(native * 100 - Math.round(native * 100)) > 1e-6 || !/^[A-Z]{3}$/.test((line as any).nativeCurrency || '') || (native > 0 && (line.credit || 0) > 0) || (native < 0 && (line.debit || 0) > 0))) throw fail('Native bank movement must have an explicit valid currency and match its ledger direction'); }
    const debitMinor = lines.reduce((sum, line) => sum + minor(line.debit), 0);
    const creditMinor = lines.reduce((sum, line) => sum + minor(line.credit), 0);
    if (!Number.isSafeInteger(debitMinor) || !Number.isSafeInteger(creditMinor) || debitMinor !== creditMinor || debitMinor === 0 ||
      lines.some(line => minor(line.debit) > 0 && minor(line.credit) > 0)) throw fail('Post a nonzero, balanced entry with one debit or credit per line');
    // 1. Enforce Financial Period Locking Controls
    const moduleMap: Record<string, string> = {
      TaxCashDeposit: 'Banking', TaxCashAllocation: 'Accountant', TaxCashReversal: 'Accountant',
      Invoice: 'Sales',
      CreditNote: 'Sales',
      CreditNoteAllocation: 'Sales',
      CreditNoteReversal: 'Sales',
      CreditNoteRefund: 'Banking',
      CreditNoteRefundReversal: 'Banking',
      PaymentReceived: 'Sales',
      PaymentReceivedReversal: 'Sales',
      Bill: 'Purchases',
      BillReversal: 'Purchases',
      PurchaseReceipt: 'Purchases',
      PurchaseReceiptReturn: 'Purchases',
      BilledSupplierReturn: 'Purchases',
      TransferDispatch: 'Accountant',
      TransferReceipt: 'Accountant',
      VendorCredit: 'Purchases',
      VendorCreditRefund: 'Banking',
      VendorCreditRefundReversal: 'Banking',
      VendorCreditAllocation: 'Purchases',
      VendorCreditReversal: 'Purchases',
      VendorAdvance: 'Purchases', VendorAdvanceApplication: 'Purchases', VendorAdvanceRefund: 'Banking', VendorAdvanceReversal: 'Purchases',
      PaymentMade: 'Purchases',
      PaymentMadeReversal: 'Purchases',
      Expense: 'Purchases',
      'Manual Journal': 'Accountant',
      'Manual Journal Reversal': 'Accountant',
      BankCurrencyRevaluation: 'Accountant', BankCurrencyRevaluationReversal: 'Accountant',
      CurrencyAdjustment: 'Accountant',
      CurrencyAdjustmentReversal: 'Accountant',
      'Fixed Asset Depreciation': 'Accountant',
      BankTransfer: 'Banking',
      BankTransferReversal: 'Banking',
      BankOpeningBalance: 'Banking',
      BankReconciliation: 'Banking',
      BankReconciliationReversal: 'Banking',
      YearEndClosing: 'Accountant'
    };
    const targetModule = moduleMap[transactionType] || 'Accountant';
    await validateTransactionLock(orgId, targetModule, date);

    const totalDebit = lines.reduce((sum, l) => sum + (l.debit || 0), 0);
    const totalCredit = lines.reduce((sum, l) => sum + (l.credit || 0), 0);

    if (!Number.isFinite(totalDebit) || !Number.isFinite(totalCredit) || Math.abs(totalDebit - totalCredit) > 0.01) {
      console.error(`Double-entry violation: Debits (${totalDebit}) do not equal Credits (${totalCredit}) for ${transactionType} ${transactionId}`);
      throw new Error(`Double-entry violation: Debits (${totalDebit}) do not equal Credits (${totalCredit})`);
    }

    const entryData = {
      sourceTaxEvidence: undefined as any,
      orgId,
      transactionId,
      transactionType,
      date,
      currency: options?.currency || await CurrencyService.getBaseCurrency(orgId),
      reversalOfId: options?.reversalOfId,
      lines: lines.map(l => ({
        accountId: l.accountId,
        nativeAmount: (l as any).nativeAmount, nativeCurrency: (l as any).nativeCurrency, releasedBankUnrealizedMinor: l.releasedBankUnrealizedMinor,
        debit: l.debit || 0,
        credit: l.credit || 0,
        contactId: l.contactId,
        description: l.description,
        branchId: l.branchId || options?.branchId,
        projectId: l.projectId || options?.projectId,
        reportingTagIds: l.reportingTagIds || options?.reportingTagIds || []
      }))
    };

    await new LedgerEntry(entryData).validate();
    const write = async (session: mongoose.ClientSession) => {
      await lockAccountingState(orgId, session);
      const references = [...new Set(entryData.lines.map(line => String(line.accountId)))];
      const accounts = await ChartOfAccount.find({ orgId, $or: [
        { _id: { $in: references.filter(reference => mongoose.isValidObjectId(reference)) } },
        { accountName: { $in: references } }
      ] }).session(session);
      const resolveAccount = (reference: string) => {
        const byId = accounts.find(account => String(account._id) === reference);
        const matches = byId ? [byId] : accounts.filter(account => account.accountName === reference);
        if (matches.length !== 1) throw fail('Select an unambiguous ledger account in this workspace: ' + reference);
        if (!options?.reversalOfId && matches[0].status !== 'Active') throw fail('The posting account is inactive: ' + reference);
        return String(matches[0]._id);
      };
      entryData.lines.forEach(line => { line.accountId = resolveAccount(String(line.accountId)); });
      if (options?.reversalOfId) {
        const original = await LedgerEntry.findOne({ _id: options.reversalOfId, orgId }).session(session);
        if (!original) throw new Error('Original posting is unavailable for reversal');
        const bankAccounts = await mongoose.connection.collection('bankaccounts').find({ orgId, chartOfAccountId: { $in: original.lines.flatMap(line => mongoose.isValidObjectId(String(line.accountId)) ? [String(line.accountId), new mongoose.Types.ObjectId(String(line.accountId))] : [String(line.accountId)]) } }, { session }).toArray();
        if (transactionType !== 'BankCurrencyRevaluationReversal' && bankAccounts.length && await mongoose.connection.collection('bankvaluations').findOne({ orgId, status: 'Posted', bankId: { $in: bankAccounts.map(bank => String(bank._id)) }, createdAt: { $gt: original.createdAt } }, { session })) throw fail('Reverse later bank closing valuations before reversing the original cash movement');
        for (const target of entryData.lines) {
          const matches = original.lines.filter(line => resolveAccount(String(line.accountId)) === String(target.accountId) &&
            Math.round(line.debit * 100) === Math.round(target.credit * 100) && Math.round(line.credit * 100) === Math.round(target.debit * 100) &&
            String(line.contactId || '') === String(target.contactId || ''));
          const categories = [...new Set(matches.map(line => line.cashFlowActivityType))];
          if (categories.length > 1) throw new Error('Reconcile ambiguous cash-flow classifications before reversal');
          if (categories[0]) (target as any).cashFlowActivityType = categories[0];
        }
      }
      const previous = await LedgerEntry.find({ orgId, transactionId }).session(session);
      if (!options?.reversalOfId) entryData.sourceTaxEvidence = await capturePostingTaxEvidence(orgId, transactionId, transactionType, session, previous[0], options?.taxSource);
      if (!options?.reversalOfId) entryData.lines = await applySourceTaxLedger(orgId, transactionType, entryData.sourceTaxEvidence, entryData.lines, entryData.currency, session);
      if (previous.length) {
        const signature = (entry: any) => JSON.stringify({
          type: entry.transactionType, date: new Date(entry.date).toISOString(), currency: entry.currency,
          reversalOfId: String(entry.reversalOfId || ''),
          sourceTaxHash: entry.sourceTaxEvidence?.sourceHash ?? null,
          lines: entry.lines.map((line: any) => JSON.stringify([String(line.accountId), minor(line.debit), minor(line.credit),
            String(line.contactId || ''), String(line.branchId || ''), String(line.projectId || ''),
            (line.reportingTagIds || []).map(String).sort(), line.description || '', line.nativeAmount ?? null, line.nativeCurrency || '', line.releasedBankUnrealizedMinor ?? 0])).sort()
        });
        if (previous.length !== 1 || previous[0].status !== 'Posted' || signature(previous[0]) !== signature(entryData))
          throw fail('The source already has a posting. Reverse it through its source workflow before changing financial values');
        return previous[0];
      }
      return new LedgerEntry(entryData).save({ session });
    };
    return options?.session ? write(options.session) : mongoose.connection.transaction(write);
  }

  static async voidTransaction(orgId: string, transactionId: string, date: Date, existingSession?: mongoose.ClientSession) {
    const write = async (session: mongoose.ClientSession) => {
      await lockAccountingState(orgId, session);
      const original = await LedgerEntry.findOne({ orgId, transactionId }).session(session);
      if (!original) return null;
      const prior = await LedgerEntry.findOne({ orgId, transactionId: transactionId + '_VOID' }).session(session);
      if (prior) return prior;
      if (original.status === 'Void') throw new Error('Reconcile the legacy void before creating another reversal');
      if (!Number.isFinite(+date) || date < new Date(original.date)) throw new Error('Reverse the posting on or after its original date');
      return this.postTransaction(orgId, transactionId + '_VOID', original.transactionType, date,
        original.lines.map(line => ({ accountId: String(line.accountId), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency, releasedBankUnrealizedMinor: line.releasedBankUnrealizedMinor !== undefined ? -line.releasedBankUnrealizedMinor : undefined, debit: line.credit || 0, credit: line.debit || 0,
          contactId: line.contactId ? String(line.contactId) : undefined, branchId: line.branchId?.toString(), projectId: line.projectId?.toString(), reportingTagIds: line.reportingTagIds?.map(String) })),
        { session, currency: original.currency, reversalOfId: original._id as mongoose.Types.ObjectId });
    };
    return existingSession ? write(existingSession) : mongoose.connection.transaction(write);
  }

  static async deleteTransaction(orgId: string, transactionId: string) {
    if (await LedgerEntry.exists({ orgId, transactionId: { $in: [transactionId, transactionId + '_VOID'] } }))
      throw Object.assign(new Error('Posted accounting history cannot be deleted. Use the source reversal workflow'), { statusCode: 409 });
  }
}
