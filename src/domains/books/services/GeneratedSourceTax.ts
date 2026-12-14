import type { ClientSession } from 'mongoose';
import { calculateSourceTax } from './SourceTaxCalculation';
import { CurrencyService } from './currencyService';
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
/** Re-evaluates retained selections for the actual generated business date. */
export async function generatedSourceTax(orgId: string, kind: string, data: any, input: any, session?: ClientSession) {
  if (!input) return data;
  const date = new Date(data.invoiceDate || data.billDate || data.creditDate || data.creditNoteDate);
  const sourceLines = data.items || data.lineItems;
  if (!Array.isArray(sourceLines) || !Array.isArray(input.lines) || sourceLines.length !== input.lines.length) throw fail('Generated source lines need actual matching tax selections');
  const context = { ...input.context };
  const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
  const exchangeRate = data.currency === baseCurrency ? 1 : await CurrencyService.getExchangeRate(orgId, data.currency, date);
  if (data.currency === 'INR') context.reportingExchangeRate = 1;
  else if (baseCurrency === 'INR') context.reportingExchangeRate = exchangeRate;
  else if (context.reportingRateDate !== date.toISOString().slice(0, 10)) throw fail('Enter an actual INR reporting rate dated for this generated foreign-currency document');
  const lines = sourceLines.map((line: any, index: number) => {
    const selected = input.lines[index], itemId = String(line.item?._id || line.item || line.itemId?._id || line.itemId || '');
    if (!selected || String(selected.itemId || '') !== itemId) throw fail('Generated item order changed; review its actual tax mapping');
    return { itemId, amount: line.amount, taxMasterId: selected.taxMasterId || input.taxMasterId, hsnSac: selected.hsnSac };
  });
  const tax = await calculateSourceTax(orgId, kind, { ...input, context, lines, currency: data.currency, date,
    partyId: String(data.customer?._id || data.customer || data.vendorId?._id || data.vendorId), branchId: data.branchId ? String(data.branchId) : context.branchId, discount: data.discount ?? 0 }, session);
  const totalMinor = tax.subtotalMinor - tax.discountMinor + tax.chargedTaxMinor + Math.round((data.adjustment ?? 0) * 100)
    + (data.taxWithheldType === 'TDS' ? -Math.round((data.taxWithheldAmount ?? 0) * 100) : data.taxWithheldType === 'TCS' ? Math.round((data.taxWithheldAmount ?? 0) * 100) : 0);
  if (!Number.isSafeInteger(totalMinor) || totalMinor < 0) throw fail('Reconcile generated source financial totals');
  return { ...data, exchangeRate, baseCurrency, baseTotal: Math.round(totalMinor * exchangeRate) / 100, sourceTaxInput: { taxMasterId: input.taxMasterId, context, lines }, taxTotal: tax.taxTotal,
    ...(kind === 'Invoice' || kind === 'CreditNote' ? { total: totalMinor / 100 } : { totalAmount: totalMinor / 100 }), balanceDue: totalMinor / 100 };
}
