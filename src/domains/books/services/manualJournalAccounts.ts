import mongoose, { type ClientSession } from 'mongoose';
import { ChartOfAccount } from '../models/ChartOfAccount';

export async function resolveManualJournalAccounts(orgId: string, lines: { account: string }[], session?: ClientSession) {
  const selected = new Map<string, string>();
  for (const line of lines) {
    const value = String(line.account || '').trim();
    if (!selected.has(value)) {
      const accounts = await ChartOfAccount.find({ $and: [{ $or: [{ orgId }, { companyId: orgId }] },
        mongoose.isValidObjectId(value) ? { _id: value } : { accountName: value }], status: 'Active' })
        .select('_id').limit(2).session(session ?? null);
      if (accounts.length !== 1) throw new Error('Select an active, unambiguous account from this organization for each journal line');
      selected.set(value, String(accounts[0]._id));
    }
    line.account = selected.get(value)!;
  }
}
