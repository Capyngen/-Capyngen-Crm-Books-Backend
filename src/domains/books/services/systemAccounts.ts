import type { ClientSession } from 'mongoose';
import { ChartOfAccount } from '../models/ChartOfAccount';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });

/**
 * The company's account for an automatic posting, created on first use. An account that someone made inactive is
 * reported instead of being replaced by a second account with the same name, which would split its balance.
 */
export async function systemAccount(orgId: string, name: string, type: string, session: ClientSession, allowedTypes?: string[]): Promise<string> {
  const matches = await ChartOfAccount.find({ orgId, $or: [{ systemAccountType: name }, { accountName: name, accountType: { $in: allowedTypes || [type] } }] }).session(session);
  const active = matches.filter(account => account.status === 'Active');
  // The account already tagged for this purpose wins over another that only shares its name.
  const tagged = active.filter(account => account.systemAccountType === name);
  const account = tagged.length === 1 ? tagged[0] : active[0];
  if (active.length > 1 && tagged.length !== 1) throw fail('Resolve ambiguous account mapping: ' + name);
  if (account) {
    if (allowedTypes && !allowedTypes.includes(account.accountType)) throw fail(`Configure the ${name} account as type ${type}`);
    return String(account._id);
  }
  if (matches.length) throw fail(`Make the existing ${name} account active before posting`);
  const created = await new ChartOfAccount({ orgId, accountName: name, accountType: type, systemAccountType: name, status: 'Active', isSystemAccount: true }).save({ session });
  return String(created._id);
}
