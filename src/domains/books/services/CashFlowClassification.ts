import mongoose from 'mongoose';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { lockAccountingState } from './accountingState';
import { validateTransactionLock } from './transactionLockService';

export async function classifyCashFlow(orgId: string, id: string, lineIndex: number, activity: string, reason: string, actor: string) {
  const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
  if (!mongoose.isValidObjectId(id) || !Number.isSafeInteger(lineIndex) || lineIndex < 0 ||
    !['Operating', 'Investing', 'Financing'].includes(activity) || !reason.trim() || reason.length > 500) throw fail('Select a posted cash-flow line, activity and classification reason');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const posting = await LedgerEntry.findOne({ _id: id, orgId, status: 'Posted' }).session(session);
    const line = posting?.lines[lineIndex];
    if (!posting || !line) throw fail('Posted ledger line not found in this workspace');
    await validateTransactionLock(orgId, 'Accountant', posting.date);
    const accounts = await ChartOfAccount.find({ orgId }).session(session);
    const accountFor = (reference: unknown) => {
      const matched = accounts.filter(account => String(account._id) === String(reference) || account.accountName === String(reference));
      if (matched.length !== 1) throw fail('Reconcile the source chart account before classification');
      return matched[0];
    };
    if (/bank|cash/i.test(accountFor(line.accountId).accountType) || !posting.lines.some(candidate => /bank|cash/i.test(accountFor(candidate.accountId).accountType))) throw fail('Classify the noncash counterpart of a posted cash movement');
    const signature = (candidate: typeof line, reverse: boolean) => [String(candidate.accountId),
      Math.round((reverse ? candidate.credit : candidate.debit) * 100), Math.round((reverse ? candidate.debit : candidate.credit) * 100), String(candidate.contactId || '')].join(':');
    const set = (target: typeof line) => {
      if (target.cashFlowActivityType === activity) return;
      target.cashFlowClassificationHistory ||= [];
      target.cashFlowClassificationHistory.push({ date: new Date(), actor, reason: reason.trim(), previous: target.cashFlowActivityType, activity });
      target.cashFlowActivityType = activity as 'Operating' | 'Investing' | 'Financing';
    };
    const mirrors = await LedgerEntry.find({ orgId, status: 'Posted', $or: [{ reversalOfId: posting._id }, { transactionId: posting.transactionId + '_VOID' }] }).session(session);
    for (const mirror of mirrors) {
      await validateTransactionLock(orgId, 'Accountant', mirror.date);
      const matching = mirror.lines.filter(candidate => signature(candidate, true) === signature(line, false));
      if (matching.length !== 1) throw fail('Reconcile the reversal line before changing its cash-flow classification');
      set(matching[0]); await mirror.save({ session });
    }
    if (posting.reversalOfId) throw fail('Classify the original cash movement so its reversal keeps the same classification');
    set(line); await posting.save({ session });
    return { ledgerEntryId: id, lineIndex, activityType: activity };
  });
}
