import mongoose, { type ClientSession } from 'mongoose';
import Item from '../models/Item';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { CurrencyService } from '../../books/services/currencyService';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 400 });
function number(value: unknown, name: string, signed = false) {
  const result = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(result) || (!signed && result < 0)) throw fail('Enter a valid ' + name);
  return result;
}
const minor = (value: number) => { const result = Math.round(value * 100); if (!Number.isSafeInteger(result)) throw fail('Purchase amount exceeds the supported range'); return result; };

export async function calculatePurchaseOrderCommercials(orgId: string, input: any, session?: ClientSession) {
  if (!orgId) throw fail('Verified workspace is required');
  const raw = input.lineItems || input.items;
  if (!Array.isArray(raw) || !raw.length || raw.length > 200) throw fail('Enter between 1 and 200 purchase lines');
  const lines = [];
  const lineIds = new Set<string>();
  for (const row of raw) {
    if (!row || typeof row !== 'object') throw fail('Enter valid purchase lines');
    if (row._id !== undefined) {
      if (!mongoose.isValidObjectId(row._id) || lineIds.has(String(row._id))) throw fail('Each purchase line must have a distinct valid identifier');
      lineIds.add(String(row._id));
    }
    const quantity = number(row.quantity, 'purchase quantity'), rate = number(row.rate, 'unit price');
    if (quantity <= 0 || Math.abs(quantity - Number(quantity.toFixed(9))) > 1e-10 || Math.abs(rate - Number(rate.toFixed(6))) > 1e-10) throw fail('Use positive quantities with up to nine decimal places and unit prices with up to six');
    const itemId = row.itemId || row.item;
    if (!mongoose.isValidObjectId(itemId) || !await Item.exists({ ...scopedIdFilter(String(itemId), orgId), isActive: { $ne: false } }).session(session || null)) throw fail('Select each purchase item from this workspace');
    const taxRate = row.taxRate === undefined ? 0 : number(row.taxRate, 'line tax rate');
    if (taxRate > 100) throw fail('Line tax rate cannot exceed 100 percent');
    lines.push({ ...(row._id ? { _id: row._id } : {}), itemDetails: typeof row.itemDetails === 'string' ? row.itemDetails.slice(0, 2000) : '', itemId, quantity, rate, amount: minor(quantity * rate) / 100, taxRate, discountAllocated: 0, netAmount: 0, taxAmount: 0,
      account: typeof row.account === 'string' && row.account.trim() ? row.account.trim() : 'Inventory Asset' });
  }
  const subtotalMinor = lines.reduce((sum, row) => sum + minor(row.amount), 0);
  const discount = number(input.discount ?? 0, 'discount');
  const discountType = input.discountType || 'amount';
  if (!['amount', 'percent'].includes(discountType) || (discountType === 'percent' && discount > 100)) throw fail('Choose a valid purchase discount');
  const discountMinor = discountType === 'percent' ? Math.round(subtotalMinor * discount / 100) : minor(discount);
  if (discountMinor > subtotalMinor) throw fail('Purchase discount exceeds the line subtotal');
  let remainingDiscount = discountMinor, remainingSubtotal = subtotalMinor;
  for (const [index, row] of lines.entries()) {
    const amount = minor(row.amount);
    const allocated = index === lines.length - 1 ? remainingDiscount : remainingSubtotal ? Math.round(remainingDiscount * amount / remainingSubtotal) : 0;
    remainingDiscount -= allocated; remainingSubtotal -= amount;
    row.discountAllocated = allocated / 100;
    row.netAmount = (amount - allocated) / 100;
    row.taxAmount = Math.round((amount - allocated) * row.taxRate / 100) / 100;
  }
  const taxMinor = lines.reduce((sum, row) => sum + minor(row.taxAmount), 0);
  const adjustment = number(input.adjustment ?? 0, 'adjustment', true);
  const withheldType = input.taxWithheldType || 'none';
  const withheld = number(input.taxWithheldAmount ?? 0, 'withheld amount');
  if (!['none', 'TDS', 'TCS'].includes(withheldType) || (withheldType === 'none' && withheld !== 0)) throw fail('Select the withholding type for an actual withholding amount');
  const totalMinor = subtotalMinor - discountMinor + taxMinor + minor(adjustment) + (withheldType === 'TCS' ? minor(withheld) : withheldType === 'TDS' ? -minor(withheld) : 0);
  if (!Number.isSafeInteger(totalMinor) || totalMinor < 0) throw fail('Purchase total cannot be negative or exceed the supported range');
  const currency = input.currency || await CurrencyService.getBaseCurrency(orgId);
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) throw fail('Select a valid purchase currency');
  return { lineItems: lines, subTotal: subtotalMinor / 100, discount, discountType, taxAmount: taxMinor / 100,
    taxWithheldType: withheldType, taxWithheldAmount: withheld, adjustment: minor(adjustment) / 100, totalAmount: totalMinor / 100, currency };
}
