import mongoose from 'mongoose';
import { ChartOfAccount } from '../models/ChartOfAccount';
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
/** Replaces the proven aggregate tax leg with the selected component accounts. */
export async function applySourceTaxLedger(orgId: string, kind: string, evidence: any, lines: any[], currency: string, session: mongoose.ClientSession) {
  const selection = evidence?.rawDocument?.sourceTaxSelection;
  if (!selection) return lines;
  const sales = ['Invoice', 'CreditNote'].includes(kind), credit = ['CreditNote', 'VendorCredit'].includes(kind);
  const rate = selection.currency === currency ? 1 : evidence.rawDocument.exchangeRate;
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) throw fail('Reconcile the actual native-to-posting exchange rate before component tax posting');
  const accounts = await ChartOfAccount.find({ orgId, _id: { $in: lines.map(line => line.accountId) } }).session(session).lean();
  const aggregateName = sales ? 'Output GST / Tax Payable' : 'Input GST / Recoverable Tax';
  const aggregates = accounts.filter(account => account.accountName === aggregateName || account.systemAccountType === aggregateName);
  const debitTax = sales ? credit : !credit;
  const expected = Math.round(selection.chargedTaxMinor * rate);
  const candidates = lines.filter(line => aggregates.some(account => String(account._id) === String(line.accountId)));
  const actual = candidates.reduce((sum, line) => sum + Math.round((debitTax ? line.debit : line.credit) * 100) - Math.round((debitTax ? line.credit : line.debit) * 100), 0);
  if (actual !== expected) throw fail('Original aggregate tax journal does not reconcile to the server-calculated component total');
  const output = lines.filter(line => !candidates.includes(line));
  let native = 0, base = 0;
  const rcm = selection.taxSystem === 'GST' && selection.context?.reverseCharge;
  for (const line of selection.lines) for (const component of line.components) {
    native += component.amountMinor; const amount = Math.round(native * rate) - base; base += amount;
    if (!Number.isSafeInteger(base)) throw fail('Component base tax exceeds supported monetary precision');
    if (!amount || rcm && sales) continue;
    const debit = debitTax ? amount / 100 : 0, creditAmount = debitTax ? 0 : amount / 100;
    output.push({ accountId: component.accountId, debit, credit: creditAmount, description: 'Source tax component: ' + component.name });
    if (rcm && !sales) output.push({ accountId: component.rcmLiabilityAccountId, debit: creditAmount, credit: debit, description: 'Reverse-charge liability: ' + component.name });
  }
  const ids = [...new Set<string>(output.map(line => String(line.accountId)))];
  const actualAccounts = await ChartOfAccount.find({ orgId, _id: { $in: ids }, status: 'Active' }).session(session).lean();
  if (actualAccounts.length !== ids.length || actualAccounts.some(account => account.currency && account.currency !== currency)) throw fail('Select active component accounts compatible with the posting currency');
  return output;
}
