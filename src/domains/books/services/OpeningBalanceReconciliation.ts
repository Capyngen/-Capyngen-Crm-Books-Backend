import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import { ChartOfAccount } from '../models/ChartOfAccount';
import LedgerEntry from '../models/LedgerEntry';
import Journal from '../models/Journal';
import { LedgerService } from './ledgerService';
import { lockAccountingState } from './accountingState';
import { validateTransactionLock } from './transactionLockService';
import { CurrencyService } from './currencyService';

type Target = { accountId: string; debit: number; credit: number };
type Input = { date: string; targets: Target[] };
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });

export async function previewOpeningBalances(orgId: string, input: Input, session?: ClientSession) {
  const currency = await CurrencyService.getBaseCurrency(orgId);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || '')) throw fail('Select a reconciliation date.');
  const date = new Date(input.date + 'T00:00:00.000Z');
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== input.date) throw fail('Select a valid reconciliation date.');
  if (!Array.isArray(input.targets) || input.targets.length < 2 || input.targets.length > 200) throw fail('Provide between 2 and 200 target account balances.');
  const seen = new Set<string>();
  const targets = input.targets.map(line => {
    if (!line || !mongoose.isValidObjectId(line.accountId) || seen.has(line.accountId)) throw fail('Select each company account once.');
    seen.add(line.accountId);
    const debit = Math.round(Number(line.debit) * 100);
    const credit = Math.round(Number(line.credit) * 100);
    if (Number(line.debit) < 0 || Number(line.credit) < 0 || ![debit, credit].every(value => Number.isSafeInteger(value) && value >= 0) || (debit && credit)) throw fail('Enter either a non-negative debit or credit balance for each account.');
    return { accountId: line.accountId, target: debit - credit };
  }).sort((left, right) => left.accountId.localeCompare(right.accountId));
  const accounts = await ChartOfAccount.find({ orgId, _id: { $in: [...seen] }, status: 'Active',
    $or: [{ currency }, { currency: { $in: [null, ''] } }] }).select('accountName').session(session ?? null).lean();
  if (accounts.length !== targets.length) throw fail('Select active ' + currency + ' accounts from this company.');
  const names = accounts.map(account => account.accountName);
  const cutoff = new Date(+date + 86400_000 - 1);
  if (await LedgerEntry.exists({ orgId, date: { $lte: cutoff }, currency: { $ne: currency },
    'lines.accountId': { $in: [...seen, ...names] } }).session(session ?? null)) {
    throw fail('Reconcile postings outside the company base currency before setting opening balances.');
  }
  const balances = await LedgerEntry.aggregate<{ _id: string; amount: number }>([
    { $match: { orgId, date: { $lte: cutoff } } }, { $unwind: '$lines' },
    { $project: { account: { $toString: '$lines.accountId' }, amount: { $subtract: ['$lines.debit', '$lines.credit'] } } },
    { $match: { account: { $in: [...seen, ...names] } } }, { $group: { _id: '$account', amount: { $sum: '$amount' } } }
  ]).session(session ?? null);
  const legacyNames = balances.filter(balance => names.includes(balance._id)).map(balance => balance._id);
  if (legacyNames.length) {
    const matchingAccounts = await ChartOfAccount.find({ orgId, accountName: { $in: legacyNames } }).select('accountName').session(session ?? null).lean();
    if (legacyNames.some(name => matchingAccounts.filter(account => account.accountName === name).length !== 1)) {
      throw fail('Reconcile ambiguous legacy account names before posting opening balances.');
    }
  }
  const rows = targets.map(line => {
    const name = accounts.find(account => String(account._id) === line.accountId)!.accountName;
    const current = Math.round(balances.filter(balance => balance._id === line.accountId || balance._id === name)
      .reduce((sum, balance) => sum + balance.amount, 0) * 100);
    return { accountId: line.accountId, name,
      current: current / 100, target: line.target / 100, adjustment: (line.target - current) / 100 };
  });
  if (Math.round(rows.reduce((sum, row) => sum + row.adjustment, 0) * 100) !== 0) throw fail('Include the matching offset accounts so the adjustment debits and credits balance.');
  await validateTransactionLock(orgId, 'Accountant', date);
  return { date, currency, rows, version: hash({ orgId, currency, date: input.date, rows }), inputHash: hash({ date: input.date, targets }) };
}

export async function postOpeningBalances(orgId: string, input: Input & { version: string; requestId: string }, actor: string) {
  if (!/^[\w-]{1,100}$/.test(input.requestId || '')) throw fail('Provide a reconciliation request ID.');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const prior = await Journal.findOne({ orgId, reconciliationKey: input.requestId }).session(session);
    if (prior) {
      const targets = input.targets.map(line => ({ accountId: line.accountId, target: Math.round(Number(line.debit) * 100) - Math.round(Number(line.credit) * 100) }))
        .sort((left, right) => left.accountId.localeCompare(right.accountId));
      if (prior.reconciliationHash !== hash({ date: input.date, targets })) throw fail('This request ID belongs to different reconciliation balances.');
      return prior;
    }
    const preview = await previewOpeningBalances(orgId, input, session);
    if (input.version !== preview.version) throw fail('Balances changed. Refresh and review the reconciliation preview.');
    const lines = preview.rows.filter(row => row.adjustment !== 0).map(row => ({ account: row.accountId,
      debits: row.adjustment > 0 ? row.adjustment : 0, credits: row.adjustment < 0 ? -row.adjustment : 0 }));
    if (!lines.length) throw fail('The selected accounts already match the target balances.');
    const id = new mongoose.Types.ObjectId();
    const total = lines.reduce((sum, line) => sum + line.debits, 0);
    const journal = await new Journal({ _id: id, orgId, date: preview.date, journalNumber: 'JRN-OPEN-' + String(id).slice(-12).toUpperCase(),
      notes: 'Opening balance reconciliation recorded by ' + actor, reportingMethod: 'accrual', currency: preview.currency,
      lineItems: lines, total, subTotal: total, status: 'Published', approvalStatus: 'Approved',
      reconciliationKey: input.requestId, reconciliationHash: preview.inputHash }).save({ session });
    await LedgerService.postTransaction(orgId, String(id), 'Manual Journal', preview.date,
      lines.map(line => ({ accountId: line.account, debit: line.debits, credit: line.credits })), { session, currency: preview.currency });
    return journal;
  });
}
