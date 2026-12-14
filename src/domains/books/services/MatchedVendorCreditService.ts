import { settleNativeBankLines } from './BankNativeSettlement';
import { BankStatementLine } from '../models/BankStatementLine';
import SupplierReturn from '../../inventory/models/SupplierReturn';
import { basePortion, creditBaseMinor, billCurrentRate, creditFxLine } from './VendorCreditCurrency';
import { lockAccountingState } from './accountingState';
import { CurrencyService } from './currencyService';
import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import Bill, { type IBill } from '../../inventory/models/Bill';
import VendorCredit, { type IVendorCredit } from '../../inventory/models/VendorCredit';
import { receiptError } from '../../inventory/services/PurchaseReceivingService';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { ChartOfAccount } from '../models/ChartOfAccount';
import LedgerEntry from '../models/LedgerEntry';
import Journal from '../models/Journal';
import { LedgerService } from './ledgerService';
import { lockMatchedBillForSettlement, validateMatchedBillSettlement } from './MatchedBillSettlement';
import { purchaseAmountMinor } from './PurchaseMatchLedger';
import { validateTransactionLock } from './transactionLockService';

type CreditLine = { nativeAmount?: number; nativeCurrency?: string; accountId: string; debit: number; credit: number; contactId?: string; branchId?: string; projectId?: string; reportingTagIds?: string[] };
type Actor = { id: string; name?: string };
type RequestedAllocation = { billId: string; amount: number };
const activeBillStatuses = ['Open', 'Partially Paid', 'Paid'];

export async function payableAccount(orgId: string, bill: IBill, session?: mongoose.ClientSession) {
  const posting = await LedgerEntry.findOne({
    orgId, transactionId: String(bill._id), transactionType: 'Bill', status: 'Posted'
  }).session(session ?? null).lean();
  if (!posting || posting.currency !== await CurrencyService.getBaseCurrency(orgId) || bill.currency !== posting.currency && (!Number.isFinite(bill.exchangeRate) || !Number.isFinite(bill.baseTotal))) throw receiptError('Reconcile original supplier bill currency and base ledger snapshots');
  const account = posting.lines.find(line => String(line.contactId) === String(bill.vendorId) &&
    purchaseAmountMinor(line.credit) === purchaseAmountMinor(bill.baseTotal ?? bill.totalAmount));
  if (!account) throw receiptError('Reconcile the Accounts Payable posting for ' + bill.billNumber);
  return String(account.accountId);
}

export async function prepareMatchedCredit(orgId: string, credit: IVendorCredit, session: mongoose.ClientSession) {
  if (!credit.currency) credit.currency = await CurrencyService.getBaseCurrency(orgId);
  if (!credit.billId) throw receiptError('Select the original matched bill', 400);
  if (credit.refunds?.length || credit.appliedToBills?.length) {
    throw receiptError('Apply or refund financial credits only after posting');
  }
  if (!(credit.creditDate instanceof Date) || !Number.isFinite(+credit.creditDate) || credit.creditDate > new Date()) {
    throw receiptError('Enter a valid credit date on or before today', 400);
  }
  const total = purchaseAmountMinor(credit.totalAmount);
  if (!total || total !== purchaseAmountMinor(credit.subTotal)) {
    throw receiptError('Enter a positive financial credit amount with no tax or withholding', 400);
  }
  const source = await lockMatchedBillForSettlement(orgId, String(credit.billId), session);
  if (!source || source.approvalStatus !== 'Approved' || !activeBillStatuses.includes(source.status) ||
      String(source.vendorId) !== String(credit.vendorId) || source.currency !== credit.currency) {
    throw receiptError('Use an approved matched bill for the same vendor and currency');
  }
  if (source.currency !== await CurrencyService.getBaseCurrency(orgId) && (!Number.isFinite(source.exchangeRate) || source.exchangeRate! <= 0 || !Number.isFinite(source.baseTotal))) throw receiptError('Reconcile the original foreign bill booking-rate snapshot');
  const others = await VendorCredit.find({
    $and: [buildTenantFilter(orgId), { billId: source._id, _id: { $ne: credit._id }, managedSettlement: true, $or: [
      { status: { $in: ['Open', 'Closed'] } }, { status: 'Draft', approvalStatus: 'Pending' }
    ] }]
  }).select('totalAmount subTotal').session(session).lean<IVendorCredit[]>();
  const credited = others.reduce((sum, other) => sum + purchaseAmountMinor(other.subTotal), 0);
  if (credited + total > purchaseAmountMinor(source.subTotal ?? source.totalAmount)) {
    throw receiptError('Financial credits exceed the original bill net amount');
  }
  const account = await ChartOfAccount.findOne({
    _id: credit.creditAccountId, orgId, status: 'Active',
    accountType: { $in: ['Expense', 'Other Expense', 'Cost Of Goods Sold', 'Cost of Goods Sold'] }
  }).session(session);
  if (!account) throw receiptError('Select an active expense or cost-of-goods-sold account');
  const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
  const rate = await CurrencyService.getExchangeRate(orgId, credit.currency!, credit.creditDate);
  credit.exchangeRate = rate; credit.baseCurrency = baseCurrency; credit.baseTotal = creditBaseMinor(total, rate) / 100; credit.postingTotalMinor = purchaseAmountMinor(credit.baseTotal);
  const { sourceBudget } = await import('../../inventory/services/LandedCostService');
  const capitalized = await mongoose.connection.collection('bookslandedcosts').findOne({ orgId, billId: source._id, clearingAccountId: account._id, status: 'Applied' }, { session }) ||
    await mongoose.connection.collection('inventorycostcorrections').findOne({ orgId, billId: source._id, clearingAccountId: account._id, status: 'Applied' }, { session }) ||
    await mongoose.connection.collection('stocksourceaccounting').findOne({ orgId, status: 'Posted', chargeMatches: { $elemMatch: { billId: String(source._id), accountId: String(account._id) } } }, { session });
  if (capitalized && await sourceBudget(orgId, String(source._id), String(account._id), baseCurrency, session) < purchaseAmountMinor(credit.baseTotal)) throw receiptError('Amend capitalized supplier charges before crediting their original expense source');

  return { payable: await payableAccount(orgId, source, session), allowance: String(account._id), total, baseTotal: purchaseAmountMinor(credit.baseTotal) };
}

async function postCreditVoucher(orgId: string, credit: IVendorCredit, lines: CreditLine[], session: mongoose.ClientSession,
  reversal?: { originalLedgerId: mongoose.Types.ObjectId; originalJournalId?: mongoose.Types.ObjectId; reason: string }) {
  const date = reversal ? new Date() : credit.creditDate;
  const type = reversal ? 'VendorCreditReversal' : 'VendorCredit';
  const transactionId = String(credit._id) + (reversal ? '_REVERSAL' : '');
  const ledger = await LedgerService.postTransaction(orgId, transactionId, type, date, lines, {
    session, currency: await CurrencyService.getBaseCurrency(orgId), reversalOfId: reversal?.originalLedgerId, taxSource: reversal ? undefined : credit
  });
  const total = lines.reduce((sum, line) => sum + purchaseAmountMinor(line.debit), 0) / 100;
  const journal = await new Journal({
    orgId, date, journalNumber: 'JRN-' + type + '-' + credit._id, referenceNumber: credit.vendorCreditNumber,
    notes: reversal?.reason || 'Vendor financial credit ' + credit.vendorCreditNumber,
    reportingMethod: 'accrual', currency: await CurrencyService.getBaseCurrency(orgId),
    lineItems: lines.map(line => ({ account: line.accountId, debits: line.debit, credits: line.credit, contact: line.contactId })),
    subTotal: total, total, status: 'Published', reversalOfId: reversal?.originalJournalId
  }).save({ session });
  return { ledger, journal, date };
}

export async function postMatchedVendorCredit(orgId: string, credit: IVendorCredit, session: mongoose.ClientSession) {
  const { payable, allowance, total, baseTotal } = await prepareMatchedCredit(orgId, credit, session);
  const { ledger } = await postCreditVoucher(orgId, credit, [
    { accountId: payable, debit: baseTotal / 100, credit: 0, contactId: String(credit.vendorId) },
    { accountId: allowance, debit: 0, credit: baseTotal / 100 }
  ], session);
  credit.status = 'Open';
  credit.approvalStatus = 'Approved';
  credit.remainingCredits = total / 100;
  credit.postingId = ledger._id;
}

function totalApplied(credit: IVendorCredit) {
  return credit.appliedToBills.reduce((sum, line) => sum + purchaseAmountMinor(line.amountApplied), 0);
}

function refundableCredit(credit: IVendorCredit) {
  return purchaseAmountMinor(credit.totalAmount) - totalApplied(credit) -
    (credit.refunds || []).filter(refund => !refund.reversal).reduce((total, refund) => total + purchaseAmountMinor(refund.amount), 0);
}

const refundAccountTypes = ['Bank', 'Cash', 'Bank Account', 'Cash Account', 'Cash and Bank'];

export async function getSupplierRefundAccounts(orgId: string) {
  return ChartOfAccount.find({ orgId, status: 'Active', accountType: { $in: refundAccountTypes } })
    .select('accountName currency').sort({ accountName: 1 }).lean();
}

export async function recordSupplierCreditRefund(orgId: string, id: string, input: {
  reference?: string; accountId?: string; amount?: number; bankAmount?: number;
}, actor: Actor) {
  const reference = typeof input.reference === 'string' ? input.reference.trim() : '';
  if (!reference || reference.length > 120 || !mongoose.isValidObjectId(input.accountId) ||
      !Number.isFinite(input.amount) || input.amount! <= 0) {
    throw receiptError('Enter the bank reference, amount and destination cash or bank account', 400);
  }
  const amount = purchaseAmountMinor(input.amount!);
  if (!amount) throw receiptError('Enter at least one paisa', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const credit = await findCredit(orgId, id, session);
    if (!credit.supplierReturnId || !['Open', 'Closed'].includes(credit.status)) {
      throw receiptError('Use a posted supplier return credit');
    }
    const entry = credit.refunds?.find(refund => refund.reference === reference);
    if (entry) {
      if (purchaseAmountMinor(entry.amount) !== amount || String(entry.accountId) !== input.accountId) {
        throw receiptError('This refund reference is already in use');
      }
      if (entry.reversal) throw receiptError('This refund reference was reversed; use a new actual bank reference');
      if (entry.bankAmount !== undefined && credit.currency !== await CurrencyService.getBaseCurrency(orgId) && (typeof input.bankAmount !== 'number' || purchaseAmountMinor(entry.bankAmount) !== purchaseAmountMinor(input.bankAmount))) throw receiptError('This refund reference has a different actual bank receipt amount');
      return credit;
    }
    if (amount > refundableCredit(credit)) throw receiptError('Refund exceeds the available supplier credit');
    const account = await ChartOfAccount.findOne({
      _id: input.accountId, orgId, status: 'Active', accountType: { $in: refundAccountTypes }
    }).session(session);
    if (!account) throw receiptError('Select an active cash or bank account');
    const posting = await creditPosting(orgId, credit, session);
    const payable = posting.lines.find(line => line.debit > 0 && String(line.contactId) === String(credit.vendorId));
    if (!payable) throw receiptError('Reconcile the original credit?s Accounts Payable posting');
    const date = new Date();
    await validateTransactionLock(orgId, 'Purchases', date);
    const transactionId = createHash('sha256').update(id + '/' + reference).digest('hex').slice(0, 24);
    const base = await CurrencyService.getBaseCurrency(orgId), currency = credit.currency || base, bankCurrency = account.currency || base;
    if (![base, currency].includes(bankCurrency)) throw receiptError('Use a cash/bank account in the base or supplier credit currency');
    if ((currency !== base || bankCurrency !== base) && (typeof input.bankAmount !== 'number' || !Number.isFinite(input.bankAmount) || input.bankAmount <= 0)) throw receiptError('Enter the actual amount received in the selected bank currency', 400);
    const receivedMinor = currency === base && bankCurrency === base ? amount : purchaseAmountMinor(input.bankAmount!);
    if (!receivedMinor || (bankCurrency === currency && receivedMinor !== amount)) throw receiptError('Enter the actual amount received in the selected bank currency');
    const bankRate = await CurrencyService.getExchangeRate(orgId, bankCurrency, date), bankBase = creditBaseMinor(receivedMinor, bankRate);
    const carryingBase = basePortion(refundableCredit(credit), amount, credit.exchangeRate || 1);
    const lines: CreditLine[] = [
      { accountId: String(account._id), nativeAmount: receivedMinor / 100, nativeCurrency: bankCurrency, debit: bankBase / 100, credit: 0 },
      { accountId: String(payable.accountId), debit: 0, credit: carryingBase / 100, contactId: String(credit.vendorId) }
    ];
    if (carryingBase !== bankBase) lines.push(await creditFxLine(orgId, carryingBase - bankBase, false, session));
    await settleNativeBankLines(orgId, lines, date, session);
    const ledger = await LedgerService.postTransaction(orgId, transactionId, 'VendorCreditRefund', date, lines, { session, currency: base });
    const total = lines.reduce((sum, row) => sum + purchaseAmountMinor(row.debit), 0) / 100;
    await new Journal({
      orgId, date, journalNumber: 'JRN-VendorCreditRefund-' + transactionId, referenceNumber: reference,
      currency: base, notes: 'Manual supplier refund for ' + credit.vendorCreditNumber, status: 'Published', reportingMethod: 'accrual',
      lineItems: lines.map(line => ({ account: line.accountId, debits: line.debit, credits: line.credit, contact: line.contactId })), total, subTotal: total
    }).save({ session });
    credit.refunds.push({ date, reference, accountId: new mongoose.Types.ObjectId(input.accountId!), amount: amount / 100, ledgerId: ledger._id, actorId: actor.id, bankAmount: receivedMinor / 100, bankCurrency, baseAmount: bankBase / 100, creditBaseAmount: carryingBase / 100 });
    const remaining = refundableCredit(credit);
    credit.remainingCredits = remaining / 100;
    credit.status = remaining ? 'Open' : 'Closed';
    return credit.save({ session });
  });
}

async function findCredit(orgId: string, id: string, session?: mongoose.ClientSession): Promise<IVendorCredit> {
  if (!mongoose.isValidObjectId(id)) throw receiptError('Vendor credit not found', 404);
  const credit = await VendorCredit.findOne(scopedIdFilter(id, orgId)).session(session ?? null);
  if (!credit) throw receiptError('Vendor credit not found', 404);
  return credit;
}

async function creditPosting(orgId: string, credit: IVendorCredit, session?: mongoose.ClientSession) {
  const postings = await LedgerEntry.find({
    orgId, transactionId: String(credit._id), transactionType: 'VendorCredit', status: 'Posted'
  }).limit(2).session(session ?? null);
  if (postings.length !== 1 || (credit.postingId && String(postings[0]._id) !== String(credit.postingId))) {
    throw receiptError('Reconcile the original vendor credit posting');
  }
  if (credit.currency !== await CurrencyService.getBaseCurrency(orgId) && (!Number.isFinite(credit.exchangeRate) || credit.exchangeRate! <= 0 || !Number.isFinite(credit.baseTotal))) throw receiptError('Reconcile original credit currency and booking-rate snapshots');
  const [posting] = postings;
  const total = credit.postingTotalMinor ?? purchaseAmountMinor(credit.baseTotal ?? credit.totalAmount);
  if (posting.currency && posting.currency !== await CurrencyService.getBaseCurrency(orgId) ||
      posting.lines.reduce((sum, line) => sum + purchaseAmountMinor(line.debit), 0) !== total ||
      posting.lines.reduce((sum, line) => sum + purchaseAmountMinor(line.credit), 0) !== total) {
    throw receiptError('The original base-currency ledger does not reconcile to this vendor credit');
  }
  return posting;
}

export async function getMatchedCreditBills(orgId: string, id: string) {
  const credit = await findCredit(orgId, id);
  if (!credit.managedSettlement || !['Open', 'Closed'].includes(credit.status)) {
    throw receiptError('Use a posted financial vendor credit');
  }
  const posting = await creditPosting(orgId, credit);
  const payable = posting.lines.find(line => line.debit > 0 && String(line.contactId) === String(credit.vendorId));
  const options = await Bill.find({ $and: [buildTenantFilter(orgId), {
    matchedReceiptBill: true, approvalStatus: 'Approved', vendorId: credit.vendorId,
    status: { $in: ['Open', 'Partially Paid'] }, balanceDue: { $gt: 0 }
  }] }).select('billNumber balanceDue currency').sort({ billDate: 1 }).lean<IBill[]>();
  const posts = await LedgerEntry.find({
    orgId, transactionType: 'Bill', status: 'Posted', transactionId: { $in: options.map(bill => String(bill._id)) },
    lines: { $elemMatch: { accountId: payable?.accountId, credit: { $gt: 0 }, contactId: String(credit.vendorId) } }
  }).select('transactionId').lean();
  const eligible = new Set(posts.map(entry => entry.transactionId));
  const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
  return options.filter(bill => eligible.has(String(bill._id)) && (bill.currency || baseCurrency) === (credit.currency || baseCurrency));
}

function changeBillBalance(bill: IBill, delta: number) {
  const total = purchaseAmountMinor(bill.totalAmount);
  if (!Number.isFinite(bill.balanceDue)) throw receiptError('Reconcile the outstanding balance on ' + bill.billNumber);
  const balance = purchaseAmountMinor(bill.balanceDue!) + delta;
  if (balance < 0 || balance > total) throw receiptError('Allocation would put the balance out of range for ' + bill.billNumber);
  bill.balanceDue = balance / 100;
  bill.status = balance === 0 ? 'Paid' : balance === total ? 'Open' : 'Partially Paid';
}

export async function changeMatchedCreditAllocation(orgId: string, id: string, input: {
  action: 'Apply' | 'Unapply'; requestId: string; items: RequestedAllocation[]; reason?: string;
}, actor: Actor) {
  if (!['Apply', 'Unapply'].includes(input?.action) || !Array.isArray(input.items) || !input.items.length || input.items.length > 100 ||
      typeof input.requestId !== 'string' || !/^[\w-]{1,100}$/.test(input.requestId)) {
    throw receiptError('Specify an allocation action, request ID and bill amounts', 400);
  }
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason.length > 500 || (input.action === 'Unapply' && !reason)) throw receiptError('Enter an unapply reason of up to 500 characters', 400);
  const request = new Map<string, number>();
  for (const line of input.items) {
    if (!mongoose.isValidObjectId(line?.billId) || !Number.isFinite(line.amount) || line.amount <= 0) {
      throw receiptError('Use a positive amount and a valid bill for every allocation', 400);
    }
    const id = String(new mongoose.Types.ObjectId(line.billId));
    const minor = purchaseAmountMinor(line.amount);
    if (!minor || request.has(id)) throw receiptError('Select each bill once with a valid amount', 400);
    request.set(id, minor);
  }

  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const credit = await findCredit(orgId, id, session);
    const repeated = credit.allocationHistory?.find(entry => entry.requestId === input.requestId);
    if (repeated) {
      if (repeated.action !== input.action || repeated.allocations.length !== request.size ||
          repeated.allocations.some(line => request.get(String(line.billId)) !== purchaseAmountMinor(line.amountApplied)) ||
          (repeated.reason || '') !== reason) throw receiptError('This request ID belongs to another allocation');
      return credit;
    }
    if (!credit.managedSettlement || !['Open', 'Closed'].includes(credit.status)) throw receiptError('Use a posted financial vendor credit');
    const date = new Date();
    await validateTransactionLock(orgId, 'Purchases', date);
    const posting = await creditPosting(orgId, credit, session);
    const ap = posting.lines.find(line => line.debit > 0 && String(line.contactId) === String(credit.vendorId));
    const active = new Map(credit.appliedToBills.map(line => [String(line.billId), purchaseAmountMinor(line.amountApplied)]));
    const amount = [...request.values()].reduce((sum, minor) => sum + minor, 0);
    const available = refundableCredit(credit);
    if (input.action === 'Apply' && amount > available) throw receiptError('Amount exceeds the available vendor credit');

    const ledgerIds: mongoose.Types.ObjectId[] = [];
    let settledNative = 0;
    for (const [billId, minor] of [...request].sort(([first], [second]) => first.localeCompare(second))) {
      const bill = await lockMatchedBillForSettlement(orgId, billId, session);
      if (!bill || bill.approvalStatus !== 'Approved' || !activeBillStatuses.includes(bill.status) ||
          String(bill.vendorId) !== String(credit.vendorId) || bill.currency !== credit.currency) {
        throw receiptError('Select an approved matched bill for the same vendor and credit currency');
      }
      if (bill.currency !== await CurrencyService.getBaseCurrency(orgId) && (!Number.isFinite(bill.exchangeRate) || bill.exchangeRate! <= 0 || !Number.isFinite(bill.baseTotal))) throw receiptError('Reconcile the original foreign bill booking-rate snapshot');
      const previous = active.get(billId) || 0;
      if (input.action === 'Apply') {
        validateMatchedBillSettlement(bill, credit.vendorId, minor / 100);
        if (await payableAccount(orgId, bill, session) !== String(ap?.accountId)) {
          throw receiptError('Select a bill using the same Accounts Payable account');
        }
        active.set(billId, previous + minor);
        changeBillBalance(bill, -minor);
      } else {
        if (minor > previous) throw receiptError('Amount exceeds the credit applied to ' + bill.billNumber);
        active.set(billId, previous - minor);
        changeBillBalance(bill, minor);
      }
      const nativeBalance = purchaseAmountMinor(bill.balanceDue!) + (input.action === 'Apply' ? minor : -minor);
      const direction = input.action === 'Apply' ? 1 : -1;
      const creditBalance = input.action === 'Apply' ? available - settledNative : available + settledNative;
      const creditBase = input.action === 'Apply' ? basePortion(creditBalance, minor, credit.exchangeRate || 1) : creditBaseMinor(creditBalance + minor, credit.exchangeRate || 1) - creditBaseMinor(creditBalance, credit.exchangeRate || 1);
      const currentRate = await billCurrentRate(orgId, bill, date, session);
      const billBase = input.action === 'Apply' ? basePortion(nativeBalance, minor, currentRate) : creditBaseMinor(nativeBalance + minor, currentRate) - creditBaseMinor(nativeBalance, currentRate);
      const billBooked = input.action === 'Apply' ? basePortion(nativeBalance, minor, bill.exchangeRate || 1) : creditBaseMinor(nativeBalance + minor, bill.exchangeRate || 1) - creditBaseMinor(nativeBalance, bill.exchangeRate || 1);
      const differenceLines: CreditLine[] = [];
      const signed = (value: number) => ({ debit: Math.max(0, value) / 100, credit: Math.max(0, -value) / 100 });
      differenceLines.push({ accountId: String(ap!.accountId), ...signed(direction * billBase), contactId: String(credit.vendorId) }, { accountId: String(ap!.accountId), ...signed(-direction * creditBase), contactId: String(credit.vendorId) });
      if (creditBase !== billBooked) differenceLines.push(await creditFxLine(orgId, direction * (creditBase - billBooked), false, session));
      if (billBooked !== billBase) differenceLines.push(await creditFxLine(orgId, direction * (billBooked - billBase), true, session));
      if (billBase !== creditBase || billBooked !== billBase) {
        const transactionId = createHash('sha256').update(id + ':allocation:' + input.requestId + ':' + billId).digest('hex').slice(0, 24);
        const allocationLedger = await LedgerService.postTransaction(orgId, transactionId, 'VendorCreditAllocation', date, differenceLines, { session, currency: await CurrencyService.getBaseCurrency(orgId) });
        ledgerIds.push(allocationLedger._id);
      }
      settledNative += minor;
      await bill.save({ session });
    }
    credit.appliedToBills = [...active].filter(([, minor]) => minor > 0).map(([billId, minor]) => ({
      billId: new mongoose.Types.ObjectId(billId), amountApplied: minor / 100
    }));
    const remaining = refundableCredit(credit);
    credit.remainingCredits = remaining / 100;
    credit.status = remaining ? 'Open' : 'Closed';
    credit.allocationHistory ??= [];
    credit.allocationHistory.push({
      requestId: input.requestId, action: input.action, reason, date, actor: actor.id, ledgerIds,
      allocations: [...request].map(([billId, minor]) => ({ billId: new mongoose.Types.ObjectId(billId), amountApplied: minor / 100 }))
    });
    return credit.save({ session });
  });
}

export async function reverseMatchedCredit(orgId: string, id: string, input: unknown, actor: Actor) {
  const reason = typeof input === 'string' ? input.trim() : '';
  if (!reason || reason.length > 500) throw receiptError('Enter a reversal reason of 1 to 500 characters', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const credit = await findCredit(orgId, id, session);
    if (credit.status === 'Void' && credit.reversal) return credit;
    if (!['Open', 'Closed'].includes(credit.status) || !credit.billId ||
        credit.refunds?.some(refund => !refund.reversal) ||
        (!credit.managedSettlement && credit.appliedToBills?.length)) {
      throw receiptError('Use a linked vendor credit with a reconcilable posting and no active refunds');
    }
    if (!credit.managedSettlement && !await lockMatchedBillForSettlement(orgId, String(credit.billId), session)) {
      throw receiptError('This reversal is for credits linked to a receipt-matched bill');
    }

    if (credit.appliedToBills.length) throw receiptError('Unapply bill allocations before reversing the vendor credit');
    const original = await creditPosting(orgId, credit, session);
    const originalJournal = await Journal.findOne({ orgId, journalNumber: 'JRN-VendorCredit-' + credit._id }).session(session);
    const { ledger, journal, date } = await postCreditVoucher(orgId, credit, original.lines.map(line => ({
      accountId: String(line.accountId), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency, releasedBankUnrealizedMinor: line.releasedBankUnrealizedMinor !== undefined ? -line.releasedBankUnrealizedMinor : undefined, debit: line.credit, credit: line.debit, contactId: line.contactId?.toString(),
      branchId: line.branchId?.toString(), projectId: line.projectId?.toString(), reportingTagIds: line.reportingTagIds?.map(String)
    })), session, { originalLedgerId: original._id, originalJournalId: originalJournal?._id, reason });

    const allocations = [...credit.appliedToBills].sort((first, second) => String(first.billId).localeCompare(String(second.billId)));
    for (const line of allocations) {
      const bill = await lockMatchedBillForSettlement(orgId, String(line.billId), session);
      if (!bill || !activeBillStatuses.includes(bill.status) || String(bill.vendorId) !== String(credit.vendorId)) {
        throw receiptError('Reconcile the linked bill before reversing this credit');
      }
      changeBillBalance(bill, purchaseAmountMinor(line.amountApplied));
      await bill.save({ session });
    }
    if (originalJournal) await originalJournal.updateOne({ $set: { reversedById: journal._id, reversalReason: reason } }, { session });
    credit.allocationHistory ??= [];
    credit.allocationHistory.push({ action: 'Reverse', allocations, date, actor: actor.id, reason });
    credit.appliedToBills = [];
    credit.remainingCredits = 0;
    credit.status = 'Void';
    credit.set('vendorCreditKey', undefined);
    credit.reversal = { date, reason, reversedBy: actor.id, reversedByName: actor.name, ledgerEntryId: ledger._id, journalId: journal._id };
    if (credit.supplierReturnId) {
      const returnId = credit.supplierReturnId;
      credit.replacedSupplierReturnId = returnId; credit.set('supplierReturnId', undefined);
      await credit.save({ session });
      const pending = await new VendorCredit({ orgId, companyId: orgId, source: 'books', currency: credit.currency, exchangeRate: credit.exchangeRate,
        baseCurrency: credit.baseCurrency, vendorId: credit.vendorId, billId: credit.billId, supplierReturnId: returnId, returnClearingBaseMinor: credit.returnClearingBaseMinor,
        returnedBillLines: credit.returnedBillLines, lineItems: credit.lineItems, subTotal: credit.subTotal, totalAmount: credit.subTotal,
        creditDate: date, vendorCreditNumber: 'Pending correction ' + credit.referenceNumber, referenceNumber: credit.referenceNumber,
        managedSettlement: true, approvalStatus: 'Draft', status: 'Draft', remainingCredits: 0 }).save({ session });
      credit.replacementCreditId = pending._id;
      const linked = await SupplierReturn.updateOne({ _id: returnId, orgId, vendorCreditId: String(credit._id) }, { $set: { vendorCreditId: String(pending._id) } }, { session });
      if (linked.matchedCount !== 1) throw receiptError('Reconcile the original physical return credit link');
    }
    return credit.save({ session });
  });
}

export async function reverseSupplierCreditRefund(orgId: string, id: string, reference: string, reason: string, actor: Actor) {
  if (typeof reference !== 'string' || !reference.trim() || typeof reason !== 'string' || !reason.trim() || reason.length > 500) throw receiptError('Actual refund reference and reversal reason are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const credit = await findCredit(orgId, id, session), refund = credit.refunds.find(row => row.reference === reference);
    if (!refund?.ledgerId || !['Open', 'Closed'].includes(credit.status)) throw receiptError('Actual active supplier refund not found');
    if (refund.reversal) return credit;
    const original = await LedgerEntry.findOne({ _id: refund.ledgerId, orgId, status: 'Posted', transactionType: 'VendorCreditRefund' }).session(session);
    if (!original) throw receiptError('Reconcile the original supplier refund posting');
    if (await BankStatementLine.exists({ orgId, reconciliationStatus: 'Reconciled', $or: [{ matchedLedgerEntryId: original._id }, { 'matchAllocations.ledgerEntryId': original._id }] }).session(session)) throw receiptError('Unmatch the original refund bank movement before reversal');
    const date = new Date(), transactionId = 'refund-reversal:' + String(refund.ledgerId);
    const ledger = await LedgerService.postTransaction(orgId, transactionId, 'VendorCreditRefundReversal', date, original.lines.map(line => ({ accountId: String(line.accountId), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency, releasedBankUnrealizedMinor: line.releasedBankUnrealizedMinor !== undefined ? -line.releasedBankUnrealizedMinor : undefined, debit: line.credit, credit: line.debit, contactId: line.contactId?.toString() })), { session, currency: original.currency, reversalOfId: original._id });
    refund.reversal = { date, reason: reason.trim(), actorId: actor.id, ledgerId: ledger._id };
    credit.remainingCredits = refundableCredit(credit) / 100; credit.status = credit.remainingCredits ? 'Open' : 'Closed';
    return credit.save({ session });
  });
}
