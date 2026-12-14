import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import BankAccount from '../models/BankAccount';
import { BankStatementLine } from '../models/BankStatementLine';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { LedgerService } from './ledgerService';
import { CurrencyService } from './currencyService';
import { lockAccountingState } from './accountingState';
import { validateTransactionLock } from './transactionLockService';

const importSchema = new mongoose.Schema({ orgId: String, bankAccountId: String, requestId: String, contentHash: String, actor: String }, { timestamps: true });
importSchema.index({ orgId: 1, bankAccountId: 1, requestId: 1 }, { unique: true });
const StatementImport = mongoose.models.StatementImport || mongoose.model('StatementImport', importSchema);

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
const cents = (value: unknown) => {
  const amount = Number(value), result = Math.round(amount * 100);
  if (!/^[+-]?\d+(?:\.\d{1,2})?$/.test(String(value)) || !Number.isFinite(amount) || !Number.isSafeInteger(result)) throw fail('Enter a valid bank amount');
  return result;
};

export async function bankContext(orgId: string, id: string, session?: ClientSession) {
  if (!mongoose.isValidObjectId(id)) throw fail('Bank account not found');
  const bank = await BankAccount.findOne({ _id: id, orgId, status: 'Active' }).session(session ?? null);
  if (!bank || !mongoose.isValidObjectId(bank.chartOfAccountId)) throw fail('Select an active bank with a linked ledger account in this workspace');
  const account = await ChartOfAccount.findOne({ _id: bank.chartOfAccountId, orgId, status: 'Active' }).session(session ?? null);
  if (!account || !['Bank', 'Cash', 'Bank Account', 'Cash Account', 'Cash and Bank', 'Credit Card', 'CreditCard'].includes(account.accountType)) throw fail('Configure an active cash, bank or credit-card ledger account');
  const base = await CurrencyService.getBaseCurrency(orgId);
  if (!/^[A-Z]{3}$/.test(bank.currency) || (account.currency && account.currency !== bank.currency)) throw fail('Bank and chart currency must agree');
  return { bank, account, base };
}

export async function refreshBankStatementTotals(orgId: string, bank: any, session: ClientSession) {
  const rows = await BankStatementLine.find({ orgId, bankAccountId: bank._id }).session(session).lean();
  let all = 0, reconciled = 0, pending = 0;
  for (const row of rows) {
    const value = cents(row.amount); all += value;
    if (row.reconciliationStatus === 'Reconciled') reconciled += value;
    if (row.reconciliationStatus === 'Unreconciled') pending += value;
  }
  const sign = bank.accountType === 'CreditCard' ? -1 : 1;
  bank.currentBalance = (cents(bank.openingBalance) + sign * all) / 100;
  bank.reconciledBalance = (cents(bank.openingBalance) + sign * reconciled) / 100;
  bank.unreconciledBalance = sign * pending / 100;
  await bank.save({ session });
}

export async function importStatementLines(orgId: string, bankId: string, statements: any[], requestId?: string, actor = 'system') {
  if (!Array.isArray(statements) || !statements.length || statements.length > 5000) throw fail('Import between 1 and 5000 statement lines');
  const rows = statements.map(line => {
    if (!line || typeof line !== 'object') throw fail('Enter valid bank statement rows');
    const date = new Date(line.date), amount = cents(line.amount), description = typeof line.description === 'string' ? line.description.trim() : '';
    if (!Number.isFinite(+date) || (typeof line.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(line.date) && date.toISOString().slice(0, 10) !== line.date) || !amount || !description || description.length > 1000) throw fail('Each bank line needs a valid date, description and nonzero signed amount');
    return { date, amount: amount / 100, description, payee: String(line.payee || ''), reference: String(line.reference || line.referenceNumber || ''),
      bankTransactionId: line.bankTransactionId ? String(line.bankTransactionId) : undefined };
  });
  if (requestId !== undefined && (typeof requestId !== 'string' || !/^[\w-]{1,100}$/.test(requestId))) throw fail('Enter a valid bank import request ID');
  const contentHash = createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  const key = requestId || contentHash;
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const { bank } = await bankContext(orgId, bankId, session);
    const old = await StatementImport.findOne({ orgId, bankAccountId: bankId, requestId: key }).session(session);
    if (old) {
      if (old.contentHash !== contentHash) throw fail('This import request ID already imported a different statement');
      return { importedCount: 0, duplicateCount: rows.length, currentBalance: bank.currentBalance };
    }
    const sameContent = await StatementImport.exists({ orgId, bankAccountId: bankId, contentHash }).session(session);
    await new StatementImport({ orgId, bankAccountId: bankId, requestId: key, contentHash, actor }).save({ session });
    if (sameContent) return { importedCount: 0, duplicateCount: rows.length, currentBalance: bank.currentBalance };
    let imported = 0;
    for (const [index, row] of rows.entries()) {
      if (row.bankTransactionId) {
        const existing = await BankStatementLine.findOne({ orgId, bankAccountId: bankId, bankTransactionId: row.bankTransactionId }).session(session);
        if (existing) {
          if (cents(existing.amount) !== cents(row.amount) || +new Date(existing.date) !== +row.date || existing.description !== row.description) throw fail('The bank transaction ID belongs to different statement values');
          continue;
        }
      }
      await new BankStatementLine({ orgId, bankAccountId: bankId, ...row, importRequestId: key, importContentHash: contentHash,
        importLineKey: createHash('sha256').update(orgId + ':' + bankId + ':' + key + ':' + index).digest('hex'), reconciliationStatus: 'Unreconciled' }).save({ session });
      imported++;
    }
    await refreshBankStatementTotals(orgId, bank, session);
    return { importedCount: imported, duplicateCount: rows.length - imported, currentBalance: bank.currentBalance };
  });
}

async function feedContext(orgId: string, id: string, session: ClientSession) {
  if (!mongoose.isValidObjectId(id)) throw fail('Statement line not found');
  const feed = await BankStatementLine.findOne({ _id: id, orgId }).session(session);
  if (!feed) throw fail('Statement line not found in this workspace');
  return { feed, ...await bankContext(orgId, String(feed.bankAccountId), session) };
}

export function nativeBankMovement(entry: any, bank: any, base: string): number {
  const lines = entry.lines.filter((line: any) => String(line.accountId) === String(bank.chartOfAccountId));
  if (bank.currency === base) return lines.reduce((sum: number, line: any) => sum + cents(line.debit) - cents(line.credit), 0);
  if (lines.some((line: any) => line.nativeCurrency !== bank.currency || typeof line.nativeAmount !== 'number')) return NaN;
  return lines.reduce((sum: number, line: any) => sum + cents(line.nativeAmount), 0);
}

async function assertMatchingLedger(orgId: string, id: string, feed: any, bank: any, base: string, session?: ClientSession) {
  if (!mongoose.isValidObjectId(id)) throw fail('Select a posted ledger transaction');
  const entry = await LedgerEntry.findOne({ _id: id, orgId, status: 'Posted' }).session(session ?? null);
  if (!entry || entry.currency !== base || entry.transactionId === String(bank._id) || /_(VOID|REVERSAL)$/.test(entry.transactionId) || entry.reversalOfId || await LedgerEntry.exists({ orgId, reversalOfId: entry._id }).session(session ?? null)) throw fail('Select an unreversed posted transaction in the bank currency');
  const amount = nativeBankMovement(entry, bank, base);
  if (amount !== cents(feed.amount)) throw fail('The posted bank movement must equal the signed statement amount');
  if (await BankStatementLine.exists({ orgId, bankAccountId: bank._id, $or: [{ matchedLedgerEntryId: entry._id }, { 'matchAllocations.ledgerEntryId': entry._id }], _id: { $ne: feed._id }, reconciliationStatus: 'Reconciled' }).session(session ?? null)) throw fail('This bank movement is already matched to another statement line');
  return entry;
}

export async function reconcileStatementLine(orgId: string, id: string, input: { ledgerEntryId?: string; recoverLegacy?: boolean; notes?: string; allocations?: { ledgerEntryId: string; amount: number }[]; accountId?: string }, actor: string) {
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const { feed, bank, base } = await feedContext(orgId, id, session);
    if (feed.reconciliationStatus === 'Reconciled' && input.recoverLegacy === true) {
      if (feed.reconciliationKind || !input.ledgerEntryId || typeof input.notes !== 'string' || !input.notes.trim() || input.notes.length > 1000) throw fail('Legacy match recovery requires the actual original posting and review evidence');
      await validateTransactionLock(orgId, 'Banking', new Date());
      const ledger = await assertMatchingLedger(orgId, input.ledgerEntryId, feed, bank, base, session);
      if (ledger.transactionType === 'BankReconciliation') throw fail('A generated legacy bank entry needs its original categorization provenance before recovery');
      feed.reconciliationKind = 'Existing'; feed.matchedLedgerEntryId = ledger._id; feed.matchedTransactionId = ledger._id; feed.matchedTransactionModel = 'LedgerEntry';
      feed.reconciliationHistory ||= []; feed.reconciliationHistory.push({ action: 'Legacy original-posting linkage reviewed', date: new Date(), actor, ledgerEntryId: String(ledger._id), notes: input.notes.trim() });
      await feed.save({ session }); return { feed, updatedBalances: bank };
    }
    if (feed.reconciliationStatus === 'Reconciled') {
      if (feed.reconciliationKind === 'Split' && Array.isArray(input.allocations) && new Set(input.allocations.map(row => row.ledgerEntryId)).size === input.allocations.length && input.allocations.length === feed.matchAllocations?.length && input.allocations.every(row => feed.matchAllocations?.some((part: { ledgerEntryId: unknown; amount: number }) => String(part.ledgerEntryId) === row.ledgerEntryId && cents(part.amount) === cents(row.amount)))) return { feed, updatedBalances: bank };
      if ((input.ledgerEntryId && String(feed.matchedLedgerEntryId) === input.ledgerEntryId) ||
        (input.accountId && feed.reconciliationKind === 'Categorized' && feed.categorizedAccountId === input.accountId)) return { feed, updatedBalances: bank };
      throw fail('This statement line is already reconciled');
    }
    if (feed.reconciliationStatus !== 'Unreconciled') throw fail('Restore this statement line before reconciliation');
    await validateTransactionLock(orgId, 'Banking', feed.date);
    let ledger;
    if (input.allocations !== undefined) {
      if (!Array.isArray(input.allocations) || !input.allocations.length || input.allocations.length > 100 || input.ledgerEntryId || input.accountId) throw fail('Select actual ledger allocations without a duplicate match/categorization action');
      const seen = new Set<string>(), allocations = []; let total = 0;
      for (const row of input.allocations) {
        if (!mongoose.isValidObjectId(row?.ledgerEntryId) || seen.has(row.ledgerEntryId) || typeof row.amount !== 'number' || !Number.isFinite(row.amount) || Math.sign(row.amount) !== Math.sign(feed.amount)) throw fail('Select each actual bank movement once with its signed native amount');
        seen.add(row.ledgerEntryId); const amount = cents(row.amount);
        const entry = await LedgerEntry.findOne({ _id: row.ledgerEntryId, orgId, status: 'Posted', currency: base }).session(session);
        if (!entry || entry.reversalOfId || entry.transactionId === String(bank._id) || await LedgerEntry.exists({ orgId, reversalOfId: entry._id }).session(session)) throw fail('Select an unreversed actual bank posting');
        const movement = nativeBankMovement(entry, bank, base);
        const matched = await BankStatementLine.find({ orgId, bankAccountId: bank._id, _id: { $ne: feed._id }, reconciliationStatus: 'Reconciled', $or: [{ matchedLedgerEntryId: entry._id }, { 'matchAllocations.ledgerEntryId': entry._id }] }).session(session);
        const used = matched.reduce((sum, other) => sum + (other.reconciliationKind === 'Split' ? (other.matchAllocations || []).filter((part: { ledgerEntryId: unknown; amount: number }) => String(part.ledgerEntryId) === row.ledgerEntryId).reduce((value: number, part: { amount: number }) => value + cents(part.amount), 0) : cents(other.amount)), 0);
        if (!Number.isFinite(movement) || Math.sign(movement) !== Math.sign(amount) || Math.abs(amount) > Math.abs(movement - used)) throw fail('Split amount exceeds the remaining original native bank movement');
        total += amount; allocations.push({ ledgerEntryId: entry._id, amount: amount / 100 });
      }
      if (total !== cents(feed.amount)) throw fail('Split native amounts must exactly equal the statement line');
      feed.matchAllocations = allocations; feed.reconciliationStatus = 'Reconciled'; feed.reconciliationKind = 'Split';
      feed.reconciliationHistory ||= []; feed.reconciliationHistory.push({ action: 'Split matched', date: new Date(), actor, ledgerEntryId: allocations.map(row => String(row.ledgerEntryId)).join(','), notes: input.notes });
      await feed.save({ session }); await refreshBankStatementTotals(orgId, bank, session); return { feed, updatedBalances: bank };
    }
    if (input.ledgerEntryId) ledger = await assertMatchingLedger(orgId, input.ledgerEntryId, feed, bank, base, session);
    else {
      if (!mongoose.isValidObjectId(input.accountId)) throw fail('Select an existing payment or an explicit ledger account for a new bank entry');
      const target = await ChartOfAccount.findOne({ _id: input.accountId, orgId, status: 'Active' }).session(session);
      if (!target || String(target._id) === String(bank.chartOfAccountId)) throw fail('Select a different active counterparty ledger account');
      if (['Accounts Receivable', 'Accounts Payable'].includes(target.accountType)) throw fail('Record the customer or vendor settlement first, then match its existing bank entry');
      if (target.currency && target.currency !== base) throw fail('Select a counterparty account in the company base currency');
      const nativeAmount = Math.abs(cents(feed.amount)) / 100;
      const rate = await CurrencyService.getExchangeRate(orgId, bank.currency, feed.date);
      const amount = Math.round(nativeAmount * rate * 100) / 100;
      if (feed.date > new Date()) throw fail('Cannot categorize a future bank transaction');
      feed.reconciliationRevision = (feed.reconciliationRevision || 0) + 1;
      ledger = await LedgerService.postTransaction(orgId, 'BANK-' + id + '-' + feed.reconciliationRevision, 'BankReconciliation', feed.date,
        feed.amount > 0 ? [{ accountId: String(bank.chartOfAccountId), nativeAmount, nativeCurrency: bank.currency, debit: amount }, { accountId: String(target._id), credit: amount }] :
          [{ accountId: String(target._id), debit: amount }, { accountId: String(bank.chartOfAccountId), nativeAmount: -nativeAmount, nativeCurrency: bank.currency, credit: amount }], { session, currency: base });
      feed.categorizedAccountId = String(target._id);
    }
    feed.reconciliationStatus = 'Reconciled'; feed.reconciliationKind = input.ledgerEntryId ? 'Existing' : 'Categorized';
    feed.matchedLedgerEntryId = ledger._id; feed.matchedTransactionId = ledger._id; feed.matchedTransactionModel = 'LedgerEntry';
    feed.reconciliationHistory ||= [];
    feed.reconciliationHistory.push({ action: 'Reconciled', date: new Date(), actor, ledgerEntryId: String(ledger._id), notes: input.notes });
    await feed.save({ session }); await refreshBankStatementTotals(orgId, bank, session);
    return { feed, updatedBalances: bank };
  });
}

export async function unmatchStatementLine(orgId: string, id: string, actor: string, reason: string) {
  if (!reason.trim() || reason.length > 500) throw fail('Provide an unmatch reason');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const { feed, bank, base } = await feedContext(orgId, id, session);
    if (feed.reconciliationStatus === 'Unreconciled') return feed;
    if (feed.reconciliationKind === 'Split') {
      await validateTransactionLock(orgId, 'Banking', new Date());
      feed.reconciliationHistory ||= []; feed.reconciliationHistory.push({ action: 'Split unmatched', date: new Date(), actor, ledgerEntryId: (feed.matchAllocations || []).map((row: { ledgerEntryId: unknown }) => String(row.ledgerEntryId)).join(','), notes: reason.trim() });
      feed.matchAllocations = []; feed.reconciliationStatus = 'Unreconciled'; feed.reconciliationKind = undefined; await feed.save({ session }); await refreshBankStatementTotals(orgId, bank, session); return feed;
    }
    if (!feed.reconciliationKind || !feed.matchedLedgerEntryId) throw fail('Reconcile this legacy match with its original posting before unmatching');
    await validateTransactionLock(orgId, 'Banking', new Date());
    if (feed.reconciliationKind === 'Categorized') {
      const original = await LedgerEntry.findOne({ _id: feed.matchedLedgerEntryId, orgId, status: 'Posted', transactionType: 'BankReconciliation' }).session(session);
      if (!original || original.currency !== base || original.lines.length !== 2 || original.transactionId !== 'BANK-' + id + '-' + feed.reconciliationRevision ||
        nativeBankMovement(original, bank, base) !== cents(feed.amount) ||
        original.lines.filter(line => String(line.accountId) === feed.categorizedAccountId).reduce((sum, line) => sum + cents(line.debit) - cents(line.credit), 0) !== -original.lines.filter(line => String(line.accountId) === String(bank.chartOfAccountId)).reduce((sum, line) => sum + cents(line.debit) - cents(line.credit), 0)) throw fail('Reconcile the original generated bank posting before unmatching');
      const date = new Date();
      if (date < new Date(original.date)) throw fail('Reverse the bank entry on or after its posting date');
      await LedgerService.postTransaction(orgId, original.transactionId + '_REVERSAL', 'BankReconciliationReversal', date,
        original.lines.map(line => ({ accountId: String(line.accountId), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency, releasedBankUnrealizedMinor: line.releasedBankUnrealizedMinor !== undefined ? -line.releasedBankUnrealizedMinor : undefined, debit: line.credit, credit: line.debit })),
        { session, currency: original.currency, reversalOfId: original._id as mongoose.Types.ObjectId });
    }
    feed.reconciliationHistory ||= [];
    feed.reconciliationHistory.push({ action: 'Unmatched', date: new Date(), actor, ledgerEntryId: String(feed.matchedLedgerEntryId), notes: reason.trim() });
    feed.reconciliationStatus = 'Unreconciled'; feed.matchedLedgerEntryId = undefined; feed.matchedTransactionId = undefined;
    feed.matchedTransactionModel = undefined; feed.reconciliationKind = undefined; feed.categorizedAccountId = undefined;
    await feed.save({ session }); await refreshBankStatementTotals(orgId, bank, session);
    return feed;
  });
}

export function bankRuleMatches(rule: any, feed: any) {
  if (!rule.isActive || (rule.bankAccountId && String(rule.bankAccountId) !== String(feed.bankAccountId)) ||
    (rule.transactionType === 'Deposit' && feed.amount < 0) || (rule.transactionType === 'Withdrawal' && feed.amount > 0) || !rule.conditions?.length) return false;
  const matches = rule.conditions.map((condition: any) => {
    const value = condition.field === 'Amount' ? Math.abs(feed.amount) : condition.field === 'Payee' ? feed.payee || '' : condition.field === 'Description' ? feed.description : undefined;
    if (value === undefined) return false;
    const text = String(value).toLowerCase(), expected = String(condition.value).toLowerCase();
    if (condition.operator === 'Contains') return text.includes(expected);
    if (condition.operator === 'StartsWith') return text.startsWith(expected);
    if (condition.operator === 'Equals') return condition.field === 'Amount' ? cents(value) === cents(condition.value) : text === expected;
    if (condition.operator === 'IsGreaterThan') return Number.isFinite(Number(condition.value)) && Number(value) > Number(condition.value);
    if (condition.operator === 'IsLessThan') return Number.isFinite(Number(condition.value)) && Number(value) < Number(condition.value);
    return false;
  });
  return rule.matchType === 'Any' ? matches.some(Boolean) : matches.every(Boolean);
}

export async function statementMatchSuggestions(orgId: string, feed: any) {
  const { bank, base } = await bankContext(orgId, String(feed.bankAccountId));
  const lower = new Date(feed.date), upper = new Date(feed.date); lower.setUTCDate(lower.getUTCDate() - 7); upper.setUTCDate(upper.getUTCDate() + 7);
  const entries = await LedgerEntry.find({ orgId, status: 'Posted', currency: base, reversalOfId: { $exists: false }, date: { $gte: lower, $lte: upper }, 'lines.accountId': { $in: [String(bank.chartOfAccountId), bank.chartOfAccountId] } }).limit(200).lean();
  const candidates = entries.filter(entry => entry.transactionId !== String(bank._id) && !/_(VOID|REVERSAL)$/.test(entry.transactionId) &&
    nativeBankMovement(entry, bank, base) === cents(feed.amount));
  if (!candidates.length) return [];
  const ids = candidates.map(entry => entry._id);
  const [reversed, used] = await Promise.all([
    LedgerEntry.find({ orgId, reversalOfId: { $in: ids } }).select('reversalOfId').lean(),
    BankStatementLine.find({ orgId, bankAccountId: bank._id, reconciliationStatus: 'Reconciled', $or: [{ matchedLedgerEntryId: { $in: ids } }, { 'matchAllocations.ledgerEntryId': { $in: ids } }], _id: { $ne: feed._id } }).select('matchedLedgerEntryId matchAllocations').lean()
  ]);
  const excluded = new Set([...reversed.map(entry => String(entry.reversalOfId)), ...used.flatMap(line => [String(line.matchedLedgerEntryId), ...(line.matchAllocations || []).map((row: { ledgerEntryId: unknown }) => String(row.ledgerEntryId))])]);
  return candidates.filter(entry => !excluded.has(String(entry._id))).map(entry => ({ ledgerEntryId: String(entry._id), transactionId: entry.transactionId, transactionType: entry.transactionType, date: entry.date, amount: feed.amount }));
}

export async function autoMatchStatementLines(orgId: string, bankId: string | undefined, actor: string) {
  const feeds = await BankStatementLine.find({ orgId, reconciliationStatus: 'Unreconciled', ...(bankId ? { bankAccountId: bankId } : {}) }).sort({ date: 1, _id: 1 }).limit(100);
  let reconciledCount = 0;
  const skipped: { id: string; reason: string }[] = [];
  for (const feed of feeds) {
    try {
      const matches = await statementMatchSuggestions(orgId, feed);
      if (matches.length !== 1) { skipped.push({ id: String(feed._id), reason: matches.length ? 'Multiple matches require review' : 'No existing posted match' }); continue; }
      await reconcileStatementLine(orgId, String(feed._id), { ledgerEntryId: matches[0].ledgerEntryId }, actor); reconciledCount++;
    } catch (error) { skipped.push({ id: String(feed._id), reason: error instanceof Error ? error.message : 'Review required' }); }
  }
  return { reconciledCount, skipped };
}
