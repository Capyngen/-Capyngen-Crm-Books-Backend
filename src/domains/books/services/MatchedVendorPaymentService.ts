import { settleNativeBankLines } from './BankNativeSettlement';
import { createHash } from 'node:crypto';
import { CurrencyService } from './currencyService';
import { basePortion, creditBaseMinor, billCurrentRate, creditFxLine } from './VendorCreditCurrency';
import { lockAccountingState } from './accountingState';
import { BankStatementLine } from '../models/BankStatementLine';
import CurrencyAdjustment from '../models/CurrencyAdjustment';
import mongoose from 'mongoose';
import Bill, { type IBill } from '../../inventory/models/Bill';
import VendorCredit from '../../inventory/models/VendorCredit';
import { receiptError } from '../../inventory/services/PurchaseReceivingService';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { ChartOfAccount } from '../models/ChartOfAccount';
import Journal from '../models/Journal';
import LedgerEntry, { type ILedgerEntry } from '../models/LedgerEntry';
import PaymentMade, { type IPaymentMade } from '../models/PaymentMade';
import { LedgerService } from './ledgerService';
import { validateMatchedBillSettlement } from './MatchedBillSettlement';
import { purchaseAmountMinor } from './PurchaseMatchLedger';
import { TransactionLockError, validateTransactionLock } from './transactionLockService';

const actualPaymentMinor = (value: number) => { if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) throw receiptError('Actual payment amounts support at most two decimal places'); return purchaseAmountMinor(value); };

function paymentAllocations(payment: IPaymentMade) {
  const amounts = new Map<string, number>();
  for (const line of payment.bills || []) {
    const amount = actualPaymentMinor(line.amountApplied);
    if (!mongoose.isValidObjectId(line.billId) || amount <= 0) throw receiptError('Enter a positive allocation for each bill', 400);
    const id = String(line.billId);
    if (amounts.has(id)) throw receiptError('Select each supplier bill once');
    amounts.set(id, amount);
  }
  if (payment.paymentType !== 'Bill Payment' || (payment.tds?.rate ?? 0) > 0) throw receiptError('Use explicit actual withholding amounts, not an assumed TDS percentage');
  const total = [...amounts.values()].reduce((sum, amount) => sum + amount, 0);
  if (!total || total !== actualPaymentMinor(payment.amount)) {
    throw receiptError('Allocate the full payment amount to the linked bills');
  }
  return [...amounts].sort(([first], [second]) => first.localeCompare(second));
}

async function lockBill(orgId: string, id: string, session: mongoose.ClientSession): Promise<IBill> {
  const bill = await Bill.findOneAndUpdate(scopedIdFilter(id, orgId),
    { $inc: { settlementRevision: 1 } }, { session, returnDocument: 'after' });
  if (!bill) throw receiptError('Allocated bill not found', 404);
  return bill;
}

async function cashAccount(orgId: string, payment: IPaymentMade, session: mongoose.ClientSession) {
  const reference = String(payment.paidThroughAccountId || payment.paidThrough || '');
  const criteria = mongoose.isValidObjectId(reference) ? { _id: reference } : { accountName: reference };
  const accounts = await ChartOfAccount.find({
    orgId, ...criteria, status: 'Active',
    accountType: { $in: ['Bank', 'Cash', 'Bank Account', 'Cash Account', 'Cash and Bank'] }
  }).session(session);
  if (accounts.length !== 1) throw receiptError('Select one unambiguous active cash or bank ledger account');
  return accounts[0];
}

async function paymentLedger(orgId: string, id: string, session?: mongoose.ClientSession) {
  return LedgerEntry.find({ orgId, transactionId: id, transactionType: 'PaymentMade', status: 'Posted' })
    .limit(2).session(session ?? null);
}

export async function prepareMatchedVendorPayment(orgId: string, payment: IPaymentMade, session: mongoose.ClientSession) {
  await lockAccountingState(orgId, session);
  const base = await CurrencyService.getBaseCurrency(orgId);
  if (!payment.currency) payment.currency = base;
  if (!(payment.paymentDate instanceof Date) || !Number.isFinite(+payment.paymentDate) || payment.paymentDate > new Date()) throw receiptError('Enter a valid payment date on or before today');
  if (!payment.referenceNumber?.trim()) throw receiptError('Record the actual manual bank/payment reference');
  const account = await cashAccount(orgId, payment, session);
  payment.paidThroughAccountId = account._id;
  payment.paidThrough = account.accountName;
  const allocations = [];
  for (const [id, minor] of paymentAllocations(payment)) {
    const bill = await lockBill(orgId, id, session);
    validateMatchedBillSettlement(bill, payment.vendorId, minor / 100);
    if ((bill.currency || base) !== payment.currency) throw receiptError('Select bills in the payment currency');
    if (new Date(bill.billDate).toISOString().slice(0, 10) > payment.paymentDate.toISOString().slice(0, 10) || (bill.get('updatedAt') && new Date(bill.get('updatedAt')).toISOString().slice(0, 10) > payment.paymentDate.toISOString().slice(0, 10))) throw receiptError('Payment date precedes the source bill or later settlement activity');
    allocations.push({ bill, minor });
  }
  return allocations;
}

type VoucherLine = { nativeAmount?: number; nativeCurrency?: string; accountId: string; debit: number; credit: number; contactId?: string; branchId?: string; projectId?: string; reportingTagIds?: string[] };

async function writePaymentJournal(
  orgId: string, payment: IPaymentMade, date: Date, lines: VoucherLine[], session: mongoose.ClientSession,
  reversal?: { reason: string; originalJournalId?: mongoose.Types.ObjectId }
) {
  const type = reversal ? 'PaymentMadeReversal' : 'PaymentMade';
  const total = lines.reduce((sum, line) => sum + purchaseAmountMinor(line.debit), 0) / 100;
  return new Journal({
    orgId, date, journalNumber: 'JRN-' + type + '-' + payment._id, referenceNumber: payment.paymentNumber,
    notes: reversal?.reason || 'Payment posted for ' + payment.paymentNumber,
    reportingMethod: 'accrual', currency: await CurrencyService.getBaseCurrency(orgId),
    lineItems: lines.map(line => ({ account: line.accountId, debits: line.debit, credits: line.credit, contact: line.contactId })),
    subTotal: total, total, status: 'Published', reversalOfId: reversal?.originalJournalId
  }).save({ session });
}

export async function postMatchedVendorPayment(orgId: string, payment: IPaymentMade, session: mongoose.ClientSession) {
  const allocations = await prepareMatchedVendorPayment(orgId, payment, session);
  const date = payment.paymentDate;
  if (!(date instanceof Date) || !Number.isFinite(+date) || date > new Date()) {
    throw receiptError('Enter a valid payment date on or before today', 400);
  }

  if (payment.approvalAmount !== undefined && Math.round(payment.approvalAmount * 100) !== Math.round(actualPaymentMinor(payment.amount) * await CurrencyService.getExchangeRate(orgId, payment.currency!, date))) throw receiptError('Original payment exchange value changed; reject and submit a corrected payment for approval');
  const supplier = String(payment.vendorId), base = await CurrencyService.getBaseCurrency(orgId);
  const rate = await CurrencyService.getExchangeRate(orgId, payment.currency!, date);
  const account = await cashAccount(orgId, payment, session), bankCurrency = account.currency || base;
  if (![base, payment.currency].includes(bankCurrency)) throw receiptError('Select a bank account in the base or payment currency');
  const gross = actualPaymentMinor(payment.amount), withholding = actualPaymentMinor(payment.withholdingAmount || 0), charges = actualPaymentMinor(payment.bankCharges || 0);
  if (withholding > gross) throw receiptError('Withholding exceeds the actual supplier settlement');
  const net = gross - withholding;
  const bankNative = bankCurrency === payment.currency ? net : payment.currency === base ? net : actualPaymentMinor(payment.bankAmount!);
  if (payment.currency !== base && bankCurrency === base && (typeof payment.bankAmount !== 'number' || !Number.isFinite(payment.bankAmount) || payment.bankAmount <= 0)) throw receiptError('Enter the actual bank-currency amount paid, excluding charges');
  const bankRate = await CurrencyService.getExchangeRate(orgId, bankCurrency, date), bankBase = creditBaseMinor(bankNative, bankRate), withholdingBase = creditBaseMinor(withholding, rate), chargesBase = creditBaseMinor(charges, bankRate);
  const lines: VoucherLine[] = [], snapshots = [];
  let currentTotal = 0, bookingTotal = 0;
  for (const { bill, minor } of allocations) {
    const payable = await LedgerEntry.findOne({ orgId, transactionId: String(bill._id), transactionType: 'Bill', status: 'Posted' }).session(session);
    const payableLine = payable?.lines.find(line => String(line.contactId) === supplier && purchaseAmountMinor(line.credit) === purchaseAmountMinor(bill.baseTotal ?? bill.totalAmount));
    if (!payableLine || payable?.currency !== base || (bill.currency !== base && (!Number.isFinite(bill.exchangeRate) || !Number.isFinite(bill.baseTotal)))) throw receiptError('Reconcile original base AP and exchange snapshot for ' + bill.billNumber);
    const currentRate = await billCurrentRate(orgId, bill, date, session), balance = purchaseAmountMinor(bill.balanceDue!);
    const carrying = basePortion(balance, minor, currentRate), booking = basePortion(balance, minor, bill.exchangeRate || 1);
    lines.push({ accountId: String(payableLine.accountId), debit: carrying / 100, credit: 0, contactId: supplier });
    currentTotal += carrying; bookingTotal += booking;
    snapshots.push({ billId: String(bill._id), nativeMinor: minor, carryingMinor: carrying, bookingMinor: booking, rate: currentRate });
  }
  lines.push({ accountId: String(account._id), nativeAmount: -(bankNative + charges) / 100, nativeCurrency: bankCurrency, debit: 0, credit: (bankBase + chargesBase) / 100 });
  if (withholding) {
    const withholdingAccount = await ChartOfAccount.findOne({ _id: payment.withholdingAccountId, orgId, status: 'Active', accountType: { $in: ['Other Current Liability', 'Other Liability'] } }).session(session);
    if (!withholdingAccount) throw receiptError('Select the actual active supplier withholding liability account');
    lines.push({ accountId: String(withholdingAccount._id), debit: 0, credit: withholdingBase / 100 });
  }
  if (charges) {
    const name = 'Bank Charges';
    const found = await ChartOfAccount.find({ orgId, accountName: name, status: 'Active', accountType: { $in: ['Expense', 'Other Expense'] } }).session(session);
    if (found.length > 1) throw receiptError('Resolve ambiguous bank-charge expense accounts');
    const expense = found[0] || await new ChartOfAccount({ orgId, accountName: name, accountType: 'Expense', status: 'Active', isSystemAccount: true }).save({ session });
    lines.push({ accountId: String(expense._id), debit: chargesBase / 100, credit: 0 });
  }
  if (bankBase + withholdingBase !== bookingTotal) lines.push(await creditFxLine(orgId, bankBase + withholdingBase - bookingTotal, false, session));
  if (bookingTotal !== currentTotal) lines.push(await creditFxLine(orgId, bookingTotal - currentTotal, true, session));
  await settleNativeBankLines(orgId, lines, date, session);
  payment.baseCurrency = base; payment.exchangeRate = rate; payment.bankCurrency = bankCurrency; payment.bankAmount = bankNative / 100;
  payment.baseTotal = lines.filter(line => line.accountId === String(account._id)).reduce((sum, line) => sum + line.credit - line.debit, 0); payment.settlementSnapshots = snapshots;
  payment.bankReleasedUnrealizedMinor = lines.filter(line => line.accountId === String(account._id)).reduce((sum, line) => sum + ((line as any).releasedBankUnrealizedMinor || 0), 0);
  payment.postingTotalMinor = lines.reduce((sum, line) => sum + purchaseAmountMinor(line.debit), 0);
  payment.postingFingerprint = createHash('sha256').update(JSON.stringify(lines.map(line => [line.accountId, purchaseAmountMinor(line.debit), purchaseAmountMinor(line.credit), line.contactId || '', (line as any).nativeAmount ?? null, (line as any).nativeCurrency || '', (line as any).releasedBankUnrealizedMinor || 0]))).digest('hex');
  await validateTransactionLock(orgId, 'Banking', date);
  const posting = await LedgerService.postTransaction(orgId, String(payment._id), 'PaymentMade', date, lines, {
    session, currency: base
  });
  await writePaymentJournal(orgId, payment, date, lines, session);
  for (const { bill, minor } of allocations) {
    const balance = purchaseAmountMinor(bill.balanceDue ?? 0) - minor;
    bill.balanceDue = balance / 100;
    bill.status = balance === 0 ? 'Paid' : 'Partially Paid';
    await bill.save({ session });
  }
  payment.status = 'Closed'; payment.set('approvalStatus', 'Approved');
  payment.settlementLedgerEntryId = posting._id;
}

async function assertLegacyBalance(orgId: string, bill: IBill, session: mongoose.ClientSession) {
  const filter = buildTenantFilter(orgId);
  const credit = await VendorCredit.exists({ $and: [filter, {
    status: { $ne: 'Void' }, $or: [
      { billId: bill._id, managedSettlement: { $ne: true } }, { 'appliedToBills.billId': bill._id }
    ]
  }] }).session(session);
  if (credit) throw receiptError('Reconcile the older payment and credit allocations on ' + bill.billNumber);

  const payments = await PaymentMade.find({
    $and: [filter, { status: 'Closed', 'bills.billId': bill._id }]
  }).select('bills').session(session).lean<IPaymentMade[]>();
  const paid = payments.flatMap(payment => payment.bills || [])
    .filter(line => String(line.billId) === String(bill._id))
    .reduce((total, line) => total + actualPaymentMinor(line.amountApplied), 0);
  if (purchaseAmountMinor(bill.totalAmount) - purchaseAmountMinor(bill.balanceDue!) !== paid) {
    throw receiptError('Reconcile the older payment allocations on ' + bill.billNumber);
  }
}

export async function reverseVendorBillPayment(orgId: string, id: string, input: { reason?: unknown; confirmed?: unknown },
  actor: { id: string; name?: string }) {
  if (!mongoose.isValidObjectId(id)) throw receiptError('Payment not found', 404);
  const reason = typeof input?.reason === 'string' ? input.reason.trim() : '';
  if (!reason || reason.length > 500) throw receiptError('Enter a reversal reason of 1 to 500 characters', 400);
  if (input?.confirmed !== true) throw receiptError('Confirm that the payment was cancelled, returned, or recorded in error', 400);

  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const payment: IPaymentMade | null = await PaymentMade.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!payment) throw receiptError('Payment not found', 404);
    if (payment.status === 'Void' && payment.reversal) return payment;
    if (payment.status !== 'Closed') throw receiptError('Only a posted payment can be reversed');

    const paymentId = String(payment._id);
    const originals = await paymentLedger(orgId, paymentId, session);
    if (originals.length !== 1 || (payment.settlementLedgerEntryId &&
        String(payment.settlementLedgerEntryId) !== String(originals[0]._id))) {
      throw receiptError('Reconcile the original payment posting before reversing it');
    }
    const [original] = originals as ILedgerEntry[];
    const base = await CurrencyService.getBaseCurrency(orgId);
    const total = payment.postingTotalMinor ?? actualPaymentMinor(payment.amount);
    if (original.currency !== base ||
        original.lines.reduce((sum, line) => sum + purchaseAmountMinor(line.debit), 0) !== total ||
        original.lines.reduce((sum, line) => sum + purchaseAmountMinor(line.credit), 0) !== total) {
      throw receiptError('The original base ledger does not reconcile to this supplier payment');
    }

    const allocations = [];
    for (const [billId, minor] of paymentAllocations(payment)) {
      const bill = await lockBill(orgId, billId, session);
      if (!['Open', 'Partially Paid', 'Paid'].includes(bill.status) || String(bill.vendorId) !== String(payment.vendorId) ||
          (bill.currency || base) !== (payment.currency || base) || !Number.isFinite(bill.balanceDue)) {
        throw receiptError('Reconcile the status or balance of ' + bill.billNumber);
      }
      if (!payment.settlementLedgerEntryId) await assertLegacyBalance(orgId, bill, session);
      const restored = purchaseAmountMinor(bill.balanceDue!) + minor;
      if (restored > purchaseAmountMinor(bill.totalAmount)) throw receiptError('Restored balance exceeds ' + bill.billNumber);
      allocations.push({ bill, restored });
    }
    if (await BankStatementLine.exists({ orgId, $or: [{ matchedLedgerEntryId: original._id }, { 'matchAllocations.ledgerEntryId': original._id }], reconciliationStatus: 'Reconciled' }).session(session)) throw receiptError('Unmatch the bank statement before reversing this payment');
    if (await CurrencyAdjustment.exists({ orgId, status: { $ne: 'Reversed' }, 'details.transactionId': { $in: allocations.map(row => String(row.bill._id)) }, adjustmentDate: { $gt: original.date } }).session(session)) throw receiptError('Reverse later bill currency valuations before restoring this settlement');
    if (payment.postingFingerprint && payment.postingFingerprint !== createHash('sha256').update(JSON.stringify(original.lines.map(line => [String(line.accountId), purchaseAmountMinor(line.debit), purchaseAmountMinor(line.credit), String(line.contactId || ''), line.nativeAmount ?? null, line.nativeCurrency || '', line.releasedBankUnrealizedMinor || 0]))).digest('hex')) throw receiptError('Original payment posting changed; reconcile its saved fingerprint');

    const date = new Date();
    const lines: VoucherLine[] = original.lines.map(line => ({
      accountId: String(line.accountId), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency, releasedBankUnrealizedMinor: line.releasedBankUnrealizedMinor !== undefined ? -line.releasedBankUnrealizedMinor : undefined, debit: line.credit, credit: line.debit,
      contactId: line.contactId?.toString(), branchId: line.branchId?.toString(), projectId: line.projectId?.toString(),
      reportingTagIds: line.reportingTagIds?.map(String)
    }));
    await validateTransactionLock(orgId, 'Banking', date);
    const ledger = await LedgerService.postTransaction(orgId, paymentId + '_REVERSAL', 'PaymentMadeReversal', date, lines, {
      session, currency: original.currency, reversalOfId: original._id
    });
    const originalJournal = await Journal.findOne({ orgId, journalNumber: 'JRN-PaymentMade-' + paymentId }).session(session);
    const journal = await writePaymentJournal(orgId, payment, date, lines, session, {
      reason, originalJournalId: originalJournal?._id
    });
    if (originalJournal) await originalJournal.updateOne({ $set: { reversedById: journal._id, reversalReason: reason } }, { session });
    for (const { bill, restored } of allocations) {
      bill.balanceDue = restored / 100;
      bill.status = restored === purchaseAmountMinor(bill.totalAmount) ? 'Open' : 'Partially Paid';
      await bill.save({ session });
    }

    payment.status = 'Void';
    payment.reversal = { reason, date, reversedBy: actor.id, reversedByName: actor.name, ledgerEntryId: ledger._id, journalId: journal._id };
    return payment.save({ session });
  }).catch(error => {
    if (error instanceof TransactionLockError) throw Object.assign(error, { statusCode: 409 });
    throw error;
  });
}
