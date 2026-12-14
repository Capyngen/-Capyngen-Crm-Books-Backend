import mongoose, { type ClientSession } from 'mongoose';
import { Tax } from '../models/Tax';
import { TaxRegistration, requireTaxRegistration } from './TaxRegistrationService';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { assertTaxPeriodUnacknowledged } from '../models/TaxFilingEvidence';

export const gstHeads = ['igst', 'cgst', 'sgst', 'utgst', 'cess'] as const;
export const taxSourceKinds = ['Invoice', 'CreditNote', 'Bill', 'VendorCredit'] as const;
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export function taxMoney(value: unknown, label: string) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 100)) || Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) throw fail('Enter an explicit nonnegative two-decimal ' + label, 400);
  return Math.round(value * 100);
}
const safe = (value: bigint) => { const result = Number(value); if (!Number.isSafeInteger(result)) throw fail('Tax calculation exceeds supported monetary precision'); return result; };
const portion = (amount: number, rate: number) => {
  if (!Number.isFinite(rate) || rate < 0 || !Number.isSafeInteger(Math.round(rate * 1e6)) || Math.abs(rate * 1e6 - Math.round(rate * 1e6)) > 1e-5) throw fail('Tax master contains an unsupported percentage');
  return safe((BigInt(amount) * BigInt(Math.round(rate * 1e6)) + 50000000n) / 100000000n);
};
const roundPortion = (amount: number, cumulative: number, total: number) => total ? safe((BigInt(amount) * BigInt(cumulative) * 2n + BigInt(total)) / (BigInt(total) * 2n)) : 0;
export async function calculateSourceTax(orgId: string, kind: string, input: any, session?: ClientSession) {
  if (!taxSourceKinds.includes(kind as any) || !input || !Array.isArray(input.lines) || !input.lines.length || input.lines.length > 500) throw fail('Select a source type and 1 to 500 actual source lines', 400);
  if (input.lines.some((row: any) => !row || typeof row !== 'object' || Array.isArray(row))) throw fail('Provide structured source lines with actual amounts and tax selections', 400);
  const sales = kind === 'Invoice' || kind === 'CreditNote';
  const currency = input.currency;
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) throw fail('Enter the actual document currency', 400);
  const sourceDate = new Date(input.date);
  if (typeof input.date !== 'string' && !(input.date instanceof Date) || !Number.isFinite(+sourceDate)) throw fail('Enter the actual document date', 400);
  if (typeof input.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.date) && sourceDate.toISOString().slice(0, 10) !== input.date) throw fail('Enter an actual calendar document date', 400);
  const amounts = input.lines.map((row: any) => taxMoney(row.amount, 'source line amount'));
  const subtotal = amounts.reduce((sum: number, value: number) => sum + value, 0), discount = taxMoney(input.discount, 'document discount');
  if (!Number.isSafeInteger(subtotal) || discount > subtotal) throw fail('Reconcile source subtotal and discount');
  const references = input.lines.map((row: any) => row.taxMasterId || input.taxMasterId);
  if (references.some((id: any) => typeof id !== 'string' || !mongoose.isValidObjectId(id))) throw fail('Select an actual tax group for every source line', 400);
  const ids = [...new Set<string>(references)];
  const masters: any[] = await Tax.find({ orgId, _id: { $in: ids }, isActive: true, taxType: { $in: [sales ? 'Sales' : 'Purchase', 'Both'] } }).session(session || null).lean();
  if (masters.length !== ids.length) throw fail('Select active tax groups for this source use in the workspace');
  if (masters.some(master => !['GST', 'Other'].includes(master.taxSystem))) throw fail('Classify the actual tax system in tax settings before using this historical group for new source calculations');
  if (masters.some(master => !Array.isArray(master.components) || !master.components.length || master.components.some((component: any) => typeof component.isCompound !== 'boolean'))) throw fail('Configure actual components and explicit compound treatment before calculating source tax');
  const gst = masters.some(master => master.taxSystem === 'GST');
  if (gst && masters.some(master => master.taxSystem !== 'GST')) throw fail('GST and other tax systems cannot be combined in one source tax selection');
  let registration: any = null, counterpartyGstin = '', rate = 1;
  if (gst) {
    const context = input.context;
    if (!context || typeof context.evidence !== 'string' || !context.evidence.trim() || context.evidence.length > 1000 || typeof context.reverseCharge !== 'boolean' || !['Registered', 'Unregistered'].includes(context.counterpartyStatus) || !['IntraState', 'InterState', 'Export', 'ZeroRated', 'Exempt', 'NonGST'].includes(context.supplyType) || !/^\d{2}$/.test(context.placeOfSupply || '')) throw fail('Enter actual GST registration, supply classification, counterparty status, reverse-charge decision and evidence', 400);
    registration = await requireTaxRegistration(orgId, context.registrationGstin, sourceDate, session);
    await assertTaxPeriodUnacknowledged(orgId, registration.gstin, sourceDate.toISOString().slice(0, 7), 'GSTR3B', session);
    if (sales) await assertTaxPeriodUnacknowledged(orgId, registration.gstin, sourceDate.toISOString().slice(0, 7), 'GSTR1', session);
    if (registration.branchId && registration.branchId !== input.branchId) throw fail('Select the registration belonging to the actual source branch');
    if (typeof input.partyId !== 'string' || !mongoose.isValidObjectId(input.partyId)) throw fail('Select the actual source counterparty', 400);
    const model: mongoose.Model<any> = sales ? (await import('../../billing/models/Customer')).default : (await import('../../inventory/models/Vendor')).default;
    const party: any = await model.findOne(scopedIdFilter(input.partyId, orgId)).session(session || null).select('gstin').lean();
    if (!party) throw fail('Counterparty is unavailable in this workspace');
    counterpartyGstin = party.gstin || '';
    if (context.counterpartyStatus === 'Registered' && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(counterpartyGstin) || context.counterpartyStatus === 'Unregistered' && counterpartyGstin) throw fail('Reconcile the actual counterparty GSTIN/status in its master first');
    rate = context.reportingExchangeRate;
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0 || currency === 'INR' && rate !== 1) throw fail('Enter the actual INR reporting rate; an INR source uses one');
    if (['Export', 'ZeroRated'].includes(context.supplyType) && !['WithTax', 'WithoutTax'].includes(context.zeroRatedPayment)) throw fail('Explicitly select with-tax or without-tax zero-rated treatment');
    if (registration.registrationType === 'Composition' && sales) throw fail('Composition taxpayers cannot issue a GST tax-charging invoice through this tax-group flow');
    if (context.reverseCharge && (['Export', 'ZeroRated', 'Exempt', 'NonGST'].includes(context.supplyType))) throw fail('Reverse-charge treatment requires its actual taxable domestic supply classification');
  }
  const accountIds = [...new Set(masters.flatMap(master => master.components.flatMap((component: any) => [component.accountId, ...(!sales && master.taxType === 'Both' ? [component.purchaseAccountId] : []), ...(input.context?.reverseCharge && !sales ? [component.rcmLiabilityAccountId] : [])])).filter(Boolean).map(String))];
  const accounts = await ChartOfAccount.find({ orgId, _id: { $in: accountIds }, status: 'Active' }).session(session || null).lean();
  let grossPrefix = 0, discountPrefix = 0, totalTax = 0;
  const lines = input.lines.map((row: any, index: number) => {
    grossPrefix += amounts[index]; const allocated = roundPortion(discount, grossPrefix, subtotal) - discountPrefix; discountPrefix += allocated;
    const taxableMinor = amounts[index] - allocated, master = masters.find(master => String(master._id) === references[index]);
    const hsnSac = row.hsnSac;
    if (gst && (typeof hsnSac !== 'string' || !/^\d{4,8}$/.test(hsnSac))) throw fail('Enter the actual HSN/SAC for every GST source line', 400);
    let priorTax = 0;
    const components = master.components.map((component: any) => {
      const head = component.statutoryHead;
      if (gst && !gstHeads.includes(head)) throw fail('Configure actual statutory heads on this GST tax master first');
      const amountMinor = portion(taxableMinor + (component.isCompound ? priorTax : 0), component.rate); priorTax += amountMinor;
      const accountId = String(!sales && master.taxType === 'Both' ? component.purchaseAccountId || '' : component.accountId);
      const account = accounts.find(account => String(account._id) === accountId);
      const allowed = sales ? ['Other Current Liability', 'Other Liability'] : ['Other Current Asset'];
      if (!account || !allowed.includes(account.accountType)) throw fail('Configure the actual active ' + (sales ? 'output liability' : 'input tax asset') + ' account on this tax group');
      if (input.context?.reverseCharge && !sales && !accounts.some(account => String(account._id) === String(component.rcmLiabilityAccountId) && ['Other Current Liability', 'Other Liability'].includes(account.accountType))) throw fail('Configure the actual reverse-charge liability account on every purchase tax component');
      return { name: component.name, statutoryHead: head || null, rate: component.rate, isCompound: component.isCompound,
        accountId, rcmLiabilityAccountId: component.rcmLiabilityAccountId ? String(component.rcmLiabilityAccountId) : null, amountMinor };
    });
    totalTax += priorTax;
    return { index, itemId: row.itemId || null, sourceLineId: row.sourceLineId || null, hsnSac: hsnSac || null, taxableMinor,
      taxMasterId: String(master._id), taxMasterName: master.name, regime: master.regime, components };
  });
  if (!Number.isSafeInteger(totalTax)) throw fail('Tax total exceeds supported precision');
  const heads = Object.fromEntries(gstHeads.map(head => [head, 0]));
  let nativePrefix = 0, inrPrefix = 0, taxablePrefix = 0, taxableInrPrefix = 0;
  for (const line of lines) {
    taxablePrefix += line.taxableMinor; const taxableINR = Math.round(taxablePrefix * rate) - taxableInrPrefix; taxableInrPrefix += taxableINR;
    (line as any).taxableINRMinor = taxableINR;
    for (const component of line.components) {
      nativePrefix += component.amountMinor; const amountINR = Math.round(nativePrefix * rate) - inrPrefix; inrPrefix += amountINR;
      (component as any).amountINRMinor = amountINR;
      if (gst) heads[component.statutoryHead] += amountINR;
    }
  }
  if (![inrPrefix, taxableInrPrefix].every(Number.isSafeInteger)) throw fail('INR reporting total exceeds supported precision');
  if (gst) {
    const ctx = input.context;
    if (heads.sgst && heads.utgst) throw fail('State and union-territory components cannot both apply');
    if (ctx.supplyType === 'IntraState' && (ctx.placeOfSupply !== registration.gstin.slice(0, 2) || heads.igst)) throw fail('Reconcile intra-state registration, place of supply and component heads');
    if (ctx.supplyType === 'InterState' && (ctx.placeOfSupply === registration.gstin.slice(0, 2) || heads.cgst || heads.sgst || heads.utgst)) throw fail('Reconcile inter-state registration, place of supply and component heads');
    if (['Export', 'ZeroRated'].includes(ctx.supplyType) && (heads.cgst || heads.sgst || heads.utgst)) throw fail('Zero-rated supplies cannot carry state/central component tax');
    if ((['Exempt', 'NonGST'].includes(ctx.supplyType) || ctx.zeroRatedPayment === 'WithoutTax') && totalTax) throw fail('Select an actual zero-tax group for exempt/non-GST/without-tax treatment');
  }
  return { version: 1, taxSystem: gst ? 'GST' : 'Other', kind, currency, date: sourceDate, subtotalMinor: subtotal, discountMinor: discount,
    assessedTaxMinor: totalTax, chargedTaxMinor: gst && input.context.reverseCharge ? 0 : totalTax,
    taxTotal: (gst && input.context.reverseCharge ? 0 : totalTax) / 100,
    registration: registration ? { id: String(registration._id), revision: registration.revision, gstin: registration.gstin, classification: registration.registrationType } : null,
    context: gst ? { ...input.context, counterpartyGstin } : null, lines, reportingExchangeRate: rate, taxableINRMinor: taxableInrPrefix, taxINRMinor: inrPrefix, heads };
}

export async function sourceTaxCatalog(orgId: string, kind: string) {
  if (!taxSourceKinds.includes(kind as any)) throw fail('Select a supported source kind', 400);
  const sales = kind === 'Invoice' || kind === 'CreditNote';
  const [taxes, registrations] = await Promise.all([
    Tax.find({ orgId, isActive: true, taxType: { $in: [sales ? 'Sales' : 'Purchase', 'Both'] } }).sort({ name: 1 }).lean(),
    TaxRegistration.aggregate([{ $match: { orgId } }, { $sort: { revision: -1 } }, { $group: { _id: '$gstin', registration: { $first: '$$ROOT' } } }])
  ]);
  return { taxes, registrations: registrations.map((row: any) => row.registration) };
}
