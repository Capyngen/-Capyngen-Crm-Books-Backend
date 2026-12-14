import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import BankAccount from '../models/BankAccount';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { LedgerService } from './ledgerService';
import { CurrencyService } from './currencyService';
import { bankContext } from './BankReconciliationService';
import { lockAccountingState } from './accountingState';
import { requireTaxRegistration } from './TaxRegistrationService';
import { validateTransactionLock } from './transactionLockService';
import { BankStatementLine } from '../models/BankStatementLine';
import { assertTaxPeriodUnacknowledged } from '../models/TaxFilingEvidence';

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const text = (value: unknown, label: string, max = 1000) => { if (typeof value !== 'string' || !value.trim() || value.length > max) throw fail('Provide actual ' + label, 400); return value.trim(); };
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const money = (value: unknown) => { if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || !Number.isSafeInteger(Math.round(value * 100)) || Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) throw fail('Enter a positive two-decimal INR amount', 400); return Math.round(value * 100); };
const date = (value: unknown) => { if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value || new Date(value) > new Date()) throw fail('Enter the actual date on or before today', 400); return new Date(value); };
const schema = new mongoose.Schema({ orgId: { type: String, required: true }, kind: String, requestId: String, requestHash: String, actorId: String,
  registrationGstin: String, date: Date, evidence: String, reason: String, reference: String, cpin: String, cin: String, bankId: String,
  depositId: String, bucketKey: String, period: String, amountMinor: Number, externalDebitTotalMinor: Number, liabilityAccountId: String,
  buckets: [mongoose.Schema.Types.Mixed], ledgerId: mongoose.Schema.Types.ObjectId, reversalOfId: String }, { timestamps: true });
schema.add({ rcmSourceId: String, rcmSnapshotId: String });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
schema.index({ orgId: 1, cin: 1 }, { unique: true, partialFilterExpression: { kind: 'Deposit' } });
schema.index({ orgId: 1, reversalOfId: 1 }, { unique: true, partialFilterExpression: { reversalOfId: { $type: 'string' } } });
schema.index({ orgId: 1, registrationGstin: 1, reference: 1, bucketKey: 1 });
export const TaxCashEvent = mongoose.models.TaxCashEvent || mongoose.model('TaxCashEvent', schema);
export const taxCashHeads = ['igst', 'cgst', 'sgst', 'utgst', 'cess'];
export const taxCashMinorHeads = ['Tax', 'Interest', 'Penalty', 'Fee', 'Others'];
async function account(orgId: string, id: unknown, types: string[], session: ClientSession) {
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) throw fail('Select an actual workspace ledger account', 400);
  const found = await ChartOfAccount.findOne({ orgId, _id: id, status: 'Active', accountType: { $in: types } }).session(session);
  if (!found || found.currency && found.currency !== 'INR') throw fail('Select an active INR-compatible account of the required type');
  return found;
}
async function write(orgId: string, actorId: string, input: any, work: (session: ClientSession, common: any) => Promise<any>) {
  text(input?.requestId, 'stable request ID', 100);
  const evidence = text(input.evidence, 'external evidence'), reason = text(input.reason, 'recording/correction reason'), postingDate = date(input.date);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const requestHash = hash(input), prior = await TaxCashEvent.findOne({ orgId, requestId: input.requestId }).session(session);
    if (prior) { if (prior.requestHash !== requestHash) throw fail('Request ID belongs to different tax-cash details'); return prior; }
    // Foreign-base tax monetary balances need their own closing valuation workflow; never silently post INR as base.
    if (await CurrencyService.getBaseCurrency(orgId) !== 'INR') throw fail('Tax cash accounting requires the INR base-currency workflow; foreign-base tax cash valuation is not configured');
    return work(session, { orgId, actorId, requestId: input.requestId, requestHash, evidence, reason, date: postingDate });
  });
}
export async function recordTaxDeposit(orgId: string, actorId: string, input: any) {
  return write(orgId, actorId, input, async (session, common) => {
    const registration = await requireTaxRegistration(orgId, input.registrationGstin, common.date, session);
    const cpin = text(input.cpin, 'portal CPIN', 100), cin = text(input.cin, 'successful bank CIN', 100), reference = text(input.reference, 'bank debit reference', 150);
    if (await TaxCashEvent.exists({ orgId, kind: 'Deposit', cin }).session(session)) throw fail('This CIN already has a recorded deposit');
    if (typeof input.bankId !== 'string') throw fail('Select the actual bank account', 400);
    const { bank, account: bankLedger, base } = await bankContext(orgId, input.bankId, session);
    if (bank.currency !== 'INR' || !['Checking', 'Savings', 'Current', 'Overdraft'].includes(bank.accountType) || !['Bank', 'Bank Account', 'Cash and Bank'].includes(bankLedger.accountType)) throw fail('Select the actual INR bank used for the government deposit');
    if (!Array.isArray(input.buckets) || !input.buckets.length || input.buckets.length > 25) throw fail('Enter the actual challan head allocations', 400);
    const keys = new Set<string>(), buckets = [];
    for (const row of input.buckets) {
      if (!taxCashHeads.includes(row?.head) || !taxCashMinorHeads.includes(row?.minorHead)) throw fail('Select actual challan major and minor heads', 400);
      const key = row.head + ':' + row.minorHead;
      if (keys.has(key)) throw fail('Record each challan head once', 400); keys.add(key);
      const cashAccount = await account(orgId, row.cashAccountId, ['Other Current Asset'], session);
      buckets.push({ key, head: row.head, minorHead: row.minorHead, amountMinor: money(row.amount), cashAccountId: String(cashAccount._id) });
    }
    const amountMinor = buckets.reduce((sum, row) => sum + row.amountMinor, 0);
    if (!Number.isSafeInteger(amountMinor)) throw fail('Challan total exceeds supported monetary precision', 400);
    const id = new mongoose.Types.ObjectId();
    const ledger = await LedgerService.postTransaction(orgId, String(id), 'TaxCashDeposit', common.date,
      [...buckets.map(row => ({ accountId: row.cashAccountId, debit: row.amountMinor / 100, credit: 0 })),
        { accountId: String(bank.chartOfAccountId), debit: 0, credit: amountMinor / 100, nativeAmount: -amountMinor / 100, nativeCurrency: 'INR' }], { session, currency: base });
    return new TaxCashEvent({ ...common, _id: id, kind: 'Deposit', registrationGstin: registration.gstin, cpin, cin, reference, bankId: String(bank._id), buckets, amountMinor, ledgerId: ledger._id }).save({ session });
  });
}
export async function allocateTaxDeposit(orgId: string, actorId: string, input: any) {
  return write(orgId, actorId, input, async (session, common) => {
    if (typeof input.depositId !== 'string' || !mongoose.isValidObjectId(input.depositId)) throw fail('Select a recorded deposit', 400);
    const deposit: any = await TaxCashEvent.findOne({ orgId, _id: input.depositId, kind: 'Deposit' }).session(session);
    if (!deposit || await TaxCashEvent.exists({ orgId, reversalOfId: String(deposit._id) }).session(session)) throw fail('Select an unreversed actual deposit');
    if (common.date < deposit.date) throw fail('Allocation date precedes the recorded deposit');
    const bucket = deposit.buckets.find((row: any) => row.key === input.bucketKey);
    if (!bucket) throw fail('Select an actual bucket in this deposit', 400);
    if (typeof input.period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(input.period) || Number(input.period.slice(0, 4)) < 1900) throw fail('Provide the actual liability period YYYY-MM', 400);
    await validateTransactionLock(orgId, 'Accountant', new Date(input.period + '-01T00:00:00.000Z'));
    await assertTaxPeriodUnacknowledged(orgId, deposit.registrationGstin, input.period, 'GSTR3B', session);
    const reference = text(input.reference, 'external cash-ledger debit reference', 150), amountMinor = money(input.amount);
    const externalDebitTotalMinor = money(input.externalDebitTotal);
    const referenceParts: any[] = await TaxCashEvent.find({ orgId, kind: 'Allocation', registrationGstin: deposit.registrationGstin, reference, bucketKey: bucket.key }).session(session).lean();
    const referenceReversals: any[] = await TaxCashEvent.find({ orgId, reversalOfId: { $in: referenceParts.map(row => String(row._id)) } }).session(session).lean();
    const activeParts = referenceParts.filter(row => !referenceReversals.some(reversal => reversal.reversalOfId === String(row._id)));
    if (activeParts.some(row => row.depositId === input.depositId)) throw fail('This external debit already has a part from this deposit/head; correct its existing journal before replacing that part');
    const referenceUsed = activeParts.reduce((sum, row) => sum + row.amountMinor, 0);
    if (activeParts.some(row => row.period !== input.period || row.externalDebitTotalMinor !== externalDebitTotalMinor) || !Number.isSafeInteger(referenceUsed + amountMinor) || referenceUsed + amountMinor > externalDebitTotalMinor) throw fail('Split allocations must agree on the external debit period/total and cannot exceed that actual head debit');
    const allocations: any[] = await TaxCashEvent.find({ orgId, kind: 'Allocation', depositId: String(deposit._id), bucketKey: bucket.key }).session(session).lean();
    const reversals: any[] = await TaxCashEvent.find({ orgId, reversalOfId: { $in: allocations.map(row => String(row._id)) } }).session(session).lean();
    const reversed = new Set(reversals.map(row => row.reversalOfId));
    const consumed = allocations.filter(row => !reversed.has(String(row._id))).reduce((sum, row) => sum + row.amountMinor, 0);
    if (!Number.isSafeInteger(consumed + amountMinor) || consumed + amountMinor > bucket.amountMinor) throw fail('Allocation exceeds the unconsumed challan head balance');
    const liability = await account(orgId, input.liabilityAccountId, ['Other Current Liability', 'Other Liability'], session);
    let rcmSourceId: string | undefined, rcmSnapshotId: string | undefined;
    if (input.rcmSourceId) {
      if (typeof input.rcmSourceId !== 'string' || !mongoose.isValidObjectId(input.rcmSourceId) || typeof input.rcmSnapshotId !== 'string' || !mongoose.isValidObjectId(input.rcmSnapshotId) || bucket.minorHead !== 'Tax') throw fail('RCM discharge needs an actual bill/current tax snapshot and a Tax minor-head bucket', 400);
      const { previewDocumentTax } = await import('./DocumentTaxSnapshotService');
      const current: any = (await previewDocumentTax(orgId, 'Bill', input.rcmSourceId, session)).current;
      if (!current || String(current._id) !== input.rcmSnapshotId || current.reverseCharge !== true || current.registrationGstin !== deposit.registrationGstin) throw fail('RCM bill tax evidence changed or belongs to another registration');
      if (new Date(current.documentDate) > common.date) throw fail('RCM discharge cannot precede the actual source date');
      const previous = await rcmDischargedComponents(orgId, input.rcmSourceId, input.rcmSnapshotId, deposit.registrationGstin, session);
      const otherSnapshots: any[] = await TaxCashEvent.find({ orgId, kind: 'Allocation', rcmSourceId: input.rcmSourceId, rcmSnapshotId: { $ne: input.rcmSnapshotId } }).session(session).lean();
      const otherCorrections: any[] = await TaxCashEvent.find({ orgId, reversalOfId: { $in: otherSnapshots.map(row => String(row._id)) } }).session(session).lean();
      if (otherSnapshots.some(row => !otherCorrections.some(correction => correction.reversalOfId === String(row._id)))) throw fail('Resolve active RCM allocations against the prior tax snapshot before reallocating a corrected source review');
      if (previous[bucket.head] + amountMinor > current.components[bucket.head]) throw fail('RCM discharge allocation exceeds this source component');
      rcmSourceId = input.rcmSourceId; rcmSnapshotId = input.rcmSnapshotId;
    }
    const cashEntries = await LedgerEntry.find({ orgId, status: 'Posted', date: { $lte: common.date }, 'lines.accountId': { $in: [bucket.cashAccountId, new mongoose.Types.ObjectId(bucket.cashAccountId)] } }).session(session).lean();
    const cashBalance = cashEntries.flatMap(row => row.lines.filter(line => String(line.accountId) === bucket.cashAccountId)).reduce((sum, line) => sum + Math.round(line.debit * 100) - Math.round(line.credit * 100), 0);
    if (!Number.isSafeInteger(cashBalance) || cashBalance < amountMinor || cashEntries.some(row => row.currency !== 'INR')) throw fail('Reconcile the actual tax cash ledger balance before allocating this deposit');
    const priorEntries = await LedgerEntry.find({ orgId, status: 'Posted', date: { $lte: common.date }, 'lines.accountId': { $in: [String(liability._id), liability._id] } }).session(session).lean();
    const balance = priorEntries.flatMap(row => row.lines.filter(line => String(line.accountId) === String(liability._id))).reduce((sum, line) => sum + Math.round(line.credit * 100) - Math.round(line.debit * 100), 0);
    if (!Number.isSafeInteger(balance) || balance < amountMinor || priorEntries.some(row => row.currency !== 'INR')) throw fail('Reconcile the accrued INR tax liability before recording its discharge');
    const id = new mongoose.Types.ObjectId();
    const ledger = await LedgerService.postTransaction(orgId, String(id), 'TaxCashAllocation', common.date, [
      { accountId: String(liability._id), debit: amountMinor / 100, credit: 0 }, { accountId: bucket.cashAccountId, debit: 0, credit: amountMinor / 100 }
    ], { session, currency: 'INR' });
    return new TaxCashEvent({ ...common, _id: id, kind: 'Allocation', registrationGstin: deposit.registrationGstin, depositId: String(deposit._id), bucketKey: bucket.key,
      period: input.period, reference, amountMinor, externalDebitTotalMinor, rcmSourceId, rcmSnapshotId, liabilityAccountId: String(liability._id), ledgerId: ledger._id }).save({ session });
  });
}
export async function reverseTaxCashEvent(orgId: string, actorId: string, input: any) {
  return write(orgId, actorId, input, async (session, common) => {
    if (typeof input.eventId !== 'string' || !mongoose.isValidObjectId(input.eventId)) throw fail('Select an actual tax-cash entry', 400);
    const original: any = await TaxCashEvent.findOne({ orgId, _id: input.eventId, kind: { $in: ['Deposit', 'Allocation'] } }).session(session);
    if (!original || common.date < original.date || await TaxCashEvent.exists({ orgId, reversalOfId: input.eventId }).session(session)) throw fail('Select an unreversed entry and a correction date on or after its posting');
    if (original.kind === 'Deposit') await validateTransactionLock(orgId, 'Banking', common.date);
    if (original.period) await validateTransactionLock(orgId, 'Accountant', new Date(original.period + '-01T00:00:00.000Z'));
    if (original.period) await assertTaxPeriodUnacknowledged(orgId, original.registrationGstin, original.period, 'GSTR3B', session);
    if (original.rcmSourceId) {
      const { GstItcReview } = await import('./GstStatementService');
      const reviews = await GstItcReview.aggregate([{ $match: { orgId, kind: 'Bill', sourceId: original.rcmSourceId } }, { $sort: { revision: -1 } },
        { $group: { _id: { statementId: '$statementId', rowId: '$rowId' }, latest: { $first: '$$ROOT' } } }]).session(session);
      if (reviews.some((row: any) => row.latest.decision === 'Eligible')) throw fail('Reverse the active source ITC review before correcting its RCM discharge evidence');
    }
    if (original.kind === 'Deposit') {
      const allocated: any[] = await TaxCashEvent.find({ orgId, kind: 'Allocation', depositId: input.eventId }).session(session).lean();
      const reversed: any[] = await TaxCashEvent.find({ orgId, reversalOfId: { $in: allocated.map(row => String(row._id)) } }).session(session).lean();
      if (allocated.some(row => !reversed.some(reversal => reversal.reversalOfId === String(row._id)))) throw fail('Reverse the active allocations before correcting this deposit');
    }
    const posting = await LedgerEntry.findOne({ orgId, _id: original.ledgerId, transactionId: String(original._id), status: 'Posted' }).session(session);
    if (!posting || posting.currency !== 'INR') throw fail('Reconcile the original journal before correction');
    if (await BankStatementLine.exists({ orgId, reconciliationStatus: 'Reconciled', $or: [
      { matchedLedgerEntryId: posting._id }, { 'matchAllocations.ledgerEntryId': posting._id }, { matchedTransactionId: posting._id, matchedTransactionModel: 'LedgerEntry' }
    ] }).session(session)) throw fail('Undo the bank statement reconciliation before correcting this cash journal');
    const id = new mongoose.Types.ObjectId();
    const ledger = await LedgerService.postTransaction(orgId, String(id), 'TaxCashReversal', common.date, posting.lines.map(line => ({
      accountId: String(line.accountId), debit: line.credit, credit: line.debit,
      nativeAmount: line.nativeAmount === undefined ? undefined : -line.nativeAmount, nativeCurrency: line.nativeCurrency
    })), { session, currency: posting.currency, reversalOfId: posting._id as mongoose.Types.ObjectId });
    return new TaxCashEvent({ ...common, _id: id, kind: 'Reversal', registrationGstin: original.registrationGstin, reversalOfId: String(original._id),
      period: original.period, depositId: original.depositId, bucketKey: original.bucketKey, amountMinor: original.amountMinor, ledgerId: ledger._id,
      reference: text(input.reference, 'external correction/reference evidence', 150) }).save({ session });
  });
}
export async function listTaxCash(orgId: string, selectedPage: unknown = 1) {
  const page = Number(selectedPage), limit = 25;
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger((page - 1) * limit)) throw fail('Select a valid history page', 400);
  const [events, total, banks, accounts] = await Promise.all([
    TaxCashEvent.find({ orgId }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), TaxCashEvent.countDocuments({ orgId }),
    BankAccount.find({ orgId, status: 'Active', currency: 'INR', accountType: { $in: ['Checking', 'Savings', 'Current', 'Overdraft'] } }).select('accountName chartOfAccountId currency').lean(),
    ChartOfAccount.find({ orgId, status: 'Active', accountType: { $in: ['Other Current Asset', 'Other Current Liability', 'Other Liability'] } }).select('accountName accountType currency').sort({ accountName: 1 }).lean()
  ]);
  const allocations: any[] = await TaxCashEvent.find({ orgId, kind: 'Allocation', depositId: { $in: events.filter((row: any) => row.kind === 'Deposit').map((row: any) => String(row._id)) } }).lean();
  const reversals: any[] = await TaxCashEvent.find({ orgId, kind: 'Reversal', reversalOfId: { $in: [...events, ...allocations].map((row: any) => String(row._id)) } }).lean();
  const reversed = new Set(reversals.map(row => row.reversalOfId));
  return { events: events.map((row: any) => ({ ...row, reversed: reversed.has(String(row._id)), buckets: row.buckets?.map((bucket: any) => ({ ...bucket,
    availableMinor: reversed.has(String(row._id)) ? 0 : bucket.amountMinor - allocations.filter(part => part.depositId === String(row._id) && part.bucketKey === bucket.key && !reversed.has(String(part._id))).reduce((sum, part) => sum + part.amountMinor, 0)
  })) })), total, page, pages: Math.ceil(total / limit), banks, accounts, baseCurrency: await CurrencyService.getBaseCurrency(orgId) };
}

export async function taxCashPeriodSummary(orgId: string, period: string) {
  const rows: any[] = await TaxCashEvent.find({ orgId, period }).sort({ date: 1, _id: 1 }).lean();
  const reversed = new Set(rows.filter(row => row.kind === 'Reversal').map(row => row.reversalOfId));
  const allocations = rows.filter(row => row.kind === 'Allocation' && !reversed.has(String(row._id)));
  const journals = await LedgerEntry.find({ orgId, _id: { $in: allocations.map(row => row.ledgerId) }, status: 'Posted' }).lean();
  const reconciled = allocations.every(row => journals.some(journal => String(journal._id) === String(row.ledgerId) && journal.transactionId === String(row._id) && journal.currency === 'INR'));
  const amount = allocations.reduce((sum, row) => sum + row.amountMinor, 0);
  return { recordedCashDischargedINR: reconciled && allocations.length && Number.isSafeInteger(amount) ? amount / 100 : null,
    journalReconciliationRequired: !reconciled, allocations };
}

export async function rcmDischargedComponents(orgId: string, sourceId: string, snapshotId: string, gstin: string, session?: ClientSession, asOf?: Date) {
  const rows: any[] = await TaxCashEvent.find({ orgId, kind: 'Allocation', rcmSourceId: sourceId, rcmSnapshotId: snapshotId, registrationGstin: gstin, ...(asOf ? { date: { $lte: asOf } } : {}) }).session(session || null).lean();
  const corrections: any[] = await TaxCashEvent.find({ orgId, reversalOfId: { $in: rows.map(row => String(row._id)) } }).session(session || null).lean();
  const active = rows.filter(row => !corrections.some(correction => correction.reversalOfId === String(row._id)));
  const totals: Record<string, number> = Object.fromEntries(taxCashHeads.map(head => [head, 0]));
  for (const row of active) {
    const journal = await LedgerEntry.findOne({ orgId, _id: row.ledgerId, transactionId: String(row._id), transactionType: 'TaxCashAllocation', status: 'Posted' }).session(session || null).lean();
    const head = row.bucketKey?.split(':')[0];
    if (!journal || !taxCashHeads.includes(head) || journal.lines.reduce((sum, line) => sum + Math.round(line.debit * 100), 0) !== row.amountMinor) throw fail('Reconcile the source-linked RCM allocation journal before claiming credit');
    totals[head] += row.amountMinor;
  }
  if (Object.values(totals).some(value => !Number.isSafeInteger(value))) throw fail('RCM discharge totals exceed supported precision');
  return totals;
}
