import { settleNativeBankLines } from './BankNativeSettlement';
import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import { ChartOfAccount } from '../models/ChartOfAccount';
import LedgerEntry from '../models/LedgerEntry';
import Bill from '../../inventory/models/Bill';
import Vendor from '../../inventory/models/Vendor';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { CurrencyService } from './currencyService';
import { LedgerService } from './ledgerService';
import { lockAccountingState } from './accountingState';
import { basePortion, billCurrentRate, creditBaseMinor, creditFxLine } from './VendorCreditCurrency';
import { purchaseAmountMinor } from './PurchaseMatchLedger';
import { payableAccount } from './MatchedVendorCreditService';
import { BankStatementLine } from '../models/BankStatementLine';
const schema = new mongoose.Schema({ orgId: String, vendorId: mongoose.Schema.Types.ObjectId, number: String, currency: String, baseCurrency: String,
  amountMinor: Number, remainingMinor: Number, remainingBaseMinor: Number, exchangeRate: Number, baseMinor: Number, accountId: String, bankId: String,
  date: Date, reference: String, evidence: String, requestId: String, fingerprint: String, actorId: String, ledgerId: mongoose.Schema.Types.ObjectId,
  status: { type: String, enum: ['Pending Approval', 'Rejected', 'Posted', 'Reversed'], default: 'Posted' },
  postingLines: [mongoose.Schema.Types.Mixed], approvalActor: String, approvalReason: String,
  allocations: [{ _id: false, requestId: String, billId: String, amountMinor: Number, baseMinor: Number, ledgerId: mongoose.Schema.Types.ObjectId, date: Date, reversedAt: Date, reversalLedgerId: mongoose.Schema.Types.ObjectId, actorId: String, reversedBy: String, reversalReason: String }],
  refunds: [{ _id: false, requestId: String, amountMinor: Number, bankAmountMinor: Number, baseMinor: Number, bankId: String, reference: String, ledgerId: mongoose.Schema.Types.ObjectId, date: Date, reversedAt: Date, reversalLedgerId: mongoose.Schema.Types.ObjectId, actorId: String, reversedBy: String, reversalReason: String }],
  reversal: { date: Date, reason: String, actorId: String, ledgerId: mongoose.Schema.Types.ObjectId }
}, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
export const VendorAdvance = mongoose.models.VendorAdvance || mongoose.model('VendorAdvance', schema);
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
const minor = (value: unknown) => { if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) throw fail('Enter an actual positive amount with two decimal places'); return purchaseAmountMinor(value); };
async function bank(orgId: string, id: string, session: mongoose.ClientSession) {
  if (!mongoose.isValidObjectId(id)) throw fail('Select an actual bank/cash chart account');
  const account = await ChartOfAccount.findOne({ _id: id, orgId, status: 'Active', accountType: { $in: ['Bank', 'Cash', 'Bank Account', 'Cash Account', 'Cash and Bank'] } }).session(session);
  if (!account) throw fail('Select an active bank/cash account'); return account;
}
export async function createVendorAdvance(orgId: string, actorId: string, input: any, approval?: { requiresApproval: boolean; roleId?: string; requestedByName?: string }) {
  if (!actorId || typeof input.requestId !== 'string' || !/^[\w-]{1,100}$/.test(input.requestId) || typeof input.reference !== 'string' || !input.reference.trim() || input.reference.length > 150 || typeof input.evidence !== 'string' || !input.evidence.trim() || input.evidence.length > 1000 || !/^[A-Z]{3}$/.test(input.currency || '')) throw fail('Record actual supplier, currency, bank reference, evidence and request ID');
  const amount = minor(input.amount), date = new Date(input.date), fingerprint = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  if (!Number.isFinite(+date) || date > new Date()) throw fail('Enter a valid advance payment date');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const prior = await VendorAdvance.findOne({ orgId, requestId: input.requestId }).session(session);
    if (prior) { if (prior.fingerprint !== fingerprint) throw fail('Advance request ID belongs to different details'); return prior; }
    const vendor = await Vendor.findOne(scopedIdFilter(String(input.vendorId), orgId)).session(session);
    if (!vendor || vendor.isActive === false || vendor.onboardingStatus !== 'Approved') throw fail('Select an actual active supplier');
    const base = await CurrencyService.getBaseCurrency(orgId), account = await bank(orgId, input.bankId, session), bankCurrency = account.currency || base;
    if (![base, input.currency].includes(bankCurrency)) throw fail('Bank must use base or advance currency');
    const bankAmount = bankCurrency === input.currency ? amount : minor(input.bankAmount), rate = await CurrencyService.getExchangeRate(orgId, input.currency, date);
    const baseAmount = creditBaseMinor(amount, rate), bankBase = creditBaseMinor(bankAmount, await CurrencyService.getExchangeRate(orgId, bankCurrency, date));
    const advanceAccount = await ChartOfAccount.findOne({ _id: input.accountId, orgId, status: 'Active', accountType: 'Other Current Asset' }).session(session);
    if (!advanceAccount || advanceAccount.currency && ![base, input.currency].includes(advanceAccount.currency)) throw fail('Select an actual supplier-advance current-asset account');
    const id = new mongoose.Types.ObjectId(), lines: any[] = [{ accountId: String(advanceAccount._id), debit: baseAmount / 100, contactId: String(vendor._id) }, { accountId: String(account._id), credit: bankBase / 100, nativeAmount: -bankAmount / 100, nativeCurrency: bankCurrency }];
    if (bankBase !== baseAmount) lines.push(await creditFxLine(orgId, bankBase - baseAmount, false, session));
    if (!approval?.requiresApproval) await settleNativeBankLines(orgId, lines, date, session);
    const ledger = approval?.requiresApproval ? null : await LedgerService.postTransaction(orgId, String(id), 'VendorAdvance', date, lines, { session, currency: base });
    const doc = await new VendorAdvance({ _id: id, orgId, actorId, vendorId: vendor._id, number: 'ADV-' + String(id).slice(-12).toUpperCase(), currency: input.currency, baseCurrency: base,
      amountMinor: amount, remainingMinor: amount, remainingBaseMinor: baseAmount, baseMinor: baseAmount, exchangeRate: rate, accountId: String(advanceAccount._id), bankId: String(account._id), date, reference: input.reference.trim(), evidence: input.evidence.trim(), requestId: input.requestId, fingerprint, ledgerId: ledger?._id, status: approval?.requiresApproval ? 'Pending Approval' : 'Posted', postingLines: lines }).save({ session });
    if (approval?.requiresApproval) { const { ApprovalWorkflowService } = await import('../../../core/services/ApprovalWorkflowService'); await ApprovalWorkflowService.submitForApproval({ orgId, module: 'payments_made', documentId: String(id), documentNumber: doc.number, amount: baseAmount / 100, customerOrVendorName: vendor.displayName, requestedBy: actorId, requestedByName: approval.requestedByName, creatorRoleId: approval.roleId }, session); }
    return doc;
  });
}
export async function actVendorAdvance(orgId: string, id: string, actorId: string, input: any) {
  if (!mongoose.isValidObjectId(id) || !actorId || !['Apply', 'Unapply', 'Refund', 'ReverseRefund', 'Reverse'].includes(input.action) || typeof input.requestId !== 'string' || !/^[\w-]{1,100}$/.test(input.requestId)) throw fail('Select an advance, actual action and stable request ID');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const advance = await VendorAdvance.findOne({ _id: id, orgId }).session(session);
    if (!advance) throw fail('Advance not found');
    if (input.action === 'Reverse' && advance.status === 'Reversed') return advance;
    if (advance.status !== 'Posted') throw fail('Advance is reversed');
    const date = new Date(), base = await CurrencyService.getBaseCurrency(orgId);
    if (base !== advance.baseCurrency) throw fail('Reconcile the original advance base currency');
    const reverse = async (ledgerId: any) => {
      if (await BankStatementLine.exists({ orgId, reconciliationStatus: 'Reconciled', $or: [{ matchedLedgerEntryId: ledgerId }, { 'matchAllocations.ledgerEntryId': ledgerId }] }).session(session)) throw fail('Unmatch the original bank movement first');
      const original = await LedgerEntry.findOne({ _id: ledgerId, orgId, status: 'Posted' }).session(session);
      if (!original) throw fail('Reconcile the original advance posting');
      return LedgerService.postTransaction(orgId, 'advance-reversal:' + String(ledgerId), 'VendorAdvanceReversal', date, original.lines.map(line => ({ accountId: String(line.accountId), debit: line.credit, credit: line.debit, contactId: line.contactId?.toString(), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency })), { session, currency: base, reversalOfId: original._id });
    };
    if (input.action === 'Apply') {
      const previous = advance.allocations.find((row: any) => row.requestId === input.requestId);
      if (previous) { if (previous.billId !== input.billId || previous.amountMinor !== minor(input.amount)) throw fail('Allocation request ID belongs to different details'); return advance; }
      const amount = minor(input.amount);
      if (amount > advance.remainingMinor) throw fail('Advance amount exceeds its remaining balance');
      const bill = await Bill.findOneAndUpdate({ ...scopedIdFilter(String(input.billId), orgId), vendorId: advance.vendorId, currency: advance.currency, approvalStatus: 'Approved', status: { $in: ['Open', 'Partially Paid'] } }, { $inc: { settlementRevision: 1 } }, { session, returnDocument: 'after' });
      if (!bill || amount > purchaseAmountMinor(bill.balanceDue!)) throw fail('Select an approved same-currency supplier bill with sufficient balance');
      if (new Date(bill.billDate) > date || bill.currency !== base && (!Number.isFinite(bill.exchangeRate) || !Number.isFinite(bill.baseTotal))) throw fail('Reconcile the actual bill date and foreign booking snapshots');
      const carrying = basePortion(purchaseAmountMinor(bill.balanceDue!), amount, await billCurrentRate(orgId, bill, date, session)), booking = basePortion(purchaseAmountMinor(bill.balanceDue!), amount, bill.exchangeRate || 1), advanceBase = (amount === advance.remainingMinor ? advance.remainingBaseMinor : Math.round(advance.remainingBaseMinor * amount / advance.remainingMinor));
      const lines: any[] = [{ accountId: await payableAccount(orgId, bill, session), debit: carrying / 100, contactId: String(advance.vendorId) }, { accountId: advance.accountId, credit: advanceBase / 100, contactId: String(advance.vendorId) }];
      if (advanceBase !== booking) lines.push(await creditFxLine(orgId, advanceBase - booking, false, session));
      if (booking !== carrying) lines.push(await creditFxLine(orgId, booking - carrying, true, session));
      const ledger = await LedgerService.postTransaction(orgId, 'advance-apply:' + id + ':' + input.requestId, 'VendorAdvanceApplication', date, lines, { session, currency: base });
      bill.balanceDue = (purchaseAmountMinor(bill.balanceDue!) - amount) / 100; bill.status = bill.balanceDue ? 'Partially Paid' : 'Paid'; await bill.save({ session });
      advance.remainingMinor -= amount; advance.remainingBaseMinor -= advanceBase; advance.allocations.push({ requestId: input.requestId, billId: String(bill._id), amountMinor: amount, baseMinor: advanceBase, ledgerId: ledger._id, date, actorId });
    } else if (input.action === 'Unapply') {
      const row = advance.allocations.find((row: any) => row.requestId === input.requestId);
      if (!row) throw fail('Select the original allocation request'); if (row.reversedAt) return advance;
      if (typeof input.reason !== 'string' || !input.reason.trim()) throw fail('An unapply reason is required');
      const bill = await Bill.findOne(scopedIdFilter(row.billId, orgId)).session(session);
      if (!bill || !['Open', 'Partially Paid', 'Paid'].includes(bill.status) || purchaseAmountMinor(bill.balanceDue!) + row.amountMinor > purchaseAmountMinor(bill.totalAmount)) throw fail('Reconcile the current bill balance');
      const currentRate = await billCurrentRate(orgId, bill, date, session);
      const restored = creditBaseMinor(purchaseAmountMinor(bill.balanceDue!) + row.amountMinor, currentRate) - creditBaseMinor(purchaseAmountMinor(bill.balanceDue!), currentRate);
      const original = await LedgerEntry.findOne({ _id: row.ledgerId, orgId }).session(session);
      const ap = original?.lines.find(line => line.debit > 0 && String(line.contactId) === String(advance.vendorId));
      if (!ap || purchaseAmountMinor(ap.debit) !== restored) throw fail('Reverse later currency valuations before unapplying this advance');
      const ledger = await reverse(row.ledgerId); row.reversedAt = date; row.reversalLedgerId = ledger._id; row.reversedBy = actorId; row.reversalReason = input.reason.trim();
      bill.balanceDue = (purchaseAmountMinor(bill.balanceDue!) + row.amountMinor) / 100; bill.status = bill.balanceDue === bill.totalAmount ? 'Open' : 'Partially Paid'; await bill.save({ session }); advance.remainingMinor += row.amountMinor; advance.remainingBaseMinor += row.baseMinor;
    } else if (input.action === 'Refund') {
      const previous = advance.refunds.find((row: any) => row.requestId === input.requestId);
      if (previous) { if (previous.amountMinor !== minor(input.amount) || previous.bankId !== input.bankId || previous.reference !== input.reference) throw fail('Refund request ID belongs to different details'); return advance; }
      const amount = minor(input.amount), account = await bank(orgId, input.bankId, session), currency = account.currency || base;
      if (amount > advance.remainingMinor || ![base, advance.currency].includes(currency) || typeof input.reference !== 'string' || !input.reference.trim()) throw fail('Enter an available advance amount and actual bank refund reference');
      const native = currency === advance.currency ? amount : minor(input.bankAmount), value = creditBaseMinor(native, await CurrencyService.getExchangeRate(orgId, currency, date)), carrying = (amount === advance.remainingMinor ? advance.remainingBaseMinor : Math.round(advance.remainingBaseMinor * amount / advance.remainingMinor));
      const lines: any[] = [{ accountId: String(account._id), debit: value / 100, nativeAmount: native / 100, nativeCurrency: currency }, { accountId: advance.accountId, credit: carrying / 100, contactId: String(advance.vendorId) }];
      if (carrying !== value) lines.push(await creditFxLine(orgId, carrying - value, false, session));
      await settleNativeBankLines(orgId, lines, date, session);
      const ledger = await LedgerService.postTransaction(orgId, 'advance-refund:' + id + ':' + input.requestId, 'VendorAdvanceRefund', date, lines, { session, currency: base });
      advance.remainingMinor -= amount; advance.remainingBaseMinor -= carrying; advance.refunds.push({ requestId: input.requestId, amountMinor: amount, bankAmountMinor: native, baseMinor: carrying, bankId: String(account._id), reference: input.reference.trim(), ledgerId: ledger._id, date, actorId });
    } else if (input.action === 'ReverseRefund') {
      const row = advance.refunds.find((row: any) => row.requestId === input.requestId);
      if (!row) throw fail('Refund not found'); if (row.reversedAt) return advance;
      if (typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 500) throw fail('Refund reversal reason is required');
      const ledger = await reverse(row.ledgerId); row.reversedAt = date; row.reversalLedgerId = ledger._id; row.reversedBy = actorId; row.reversalReason = input.reason.trim(); advance.remainingMinor += row.amountMinor; advance.remainingBaseMinor += row.baseMinor;
    } else {
      if (advance.remainingMinor !== advance.amountMinor || advance.remainingBaseMinor !== advance.baseMinor || advance.allocations.some((row: any) => !row.reversedAt) || advance.refunds.some((row: any) => !row.reversedAt) || typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 500) throw fail('Unapply/refund reversals first, and provide an advance reversal reason');
      const ledger = await reverse(advance.ledgerId); advance.status = 'Reversed'; advance.reversal = { date, reason: input.reason.trim(), actorId, ledgerId: ledger._id };
    }
    return advance.save({ session });
  });
}

export async function resolveAdvanceApproval(orgId: string, id: string, actorId: string, verdict: 'Approved' | 'Rejected', reason: string, session: mongoose.ClientSession) {
  await lockAccountingState(orgId, session);
  const doc = await VendorAdvance.findOne({ _id: id, orgId, status: 'Pending Approval' }).session(session);
  if (!doc) throw fail('Supplier advance is no longer pending approval');
  if (verdict === 'Rejected') { if (!reason.trim()) throw fail('A rejection reason is required'); doc.status = 'Rejected'; }
  else {
    if (doc.baseCurrency !== await CurrencyService.getBaseCurrency(orgId)) throw fail('Reconcile the original advance base currency before approval');
    const supplier = await Vendor.findOne(scopedIdFilter(String(doc.vendorId), orgId)).session(session);
    if (!supplier || supplier.isActive === false || supplier.onboardingStatus !== 'Approved') throw fail('Supplier approval is no longer active');
    if (await CurrencyService.getExchangeRate(orgId, doc.currency, doc.date) !== doc.exchangeRate) throw fail('Original exchange-rate evidence changed; reject and review a corrected advance');
    const cash = await bank(orgId, doc.bankId, session);
    const asset = await ChartOfAccount.findOne({ _id: doc.accountId, orgId, status: 'Active', accountType: 'Other Current Asset' }).session(session);
    const bankLine = doc.postingLines.find((line: any) => line.accountId === doc.bankId);
    if (!asset || !bankLine || (cash.currency || doc.baseCurrency) !== bankLine.nativeCurrency || Math.round(bankLine.credit * 100) !== creditBaseMinor(Math.round(-bankLine.nativeAmount * 100), await CurrencyService.getExchangeRate(orgId, bankLine.nativeCurrency, doc.date))) throw fail('Bank/asset mapping or original bank exchange evidence changed; reject and review the advance');
    await settleNativeBankLines(orgId, doc.postingLines, doc.date, session);
    const ledger = await LedgerService.postTransaction(orgId, String(doc._id), 'VendorAdvance', doc.date, doc.postingLines, { session, currency: doc.baseCurrency });
    doc.ledgerId = ledger._id; doc.status = 'Posted';
  }
  doc.approvalActor = actorId; doc.approvalReason = reason; return doc.save({ session });
}
