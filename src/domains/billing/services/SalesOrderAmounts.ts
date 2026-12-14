import type { ISalesOrderItem } from '../models/SalesOrder';

function cents(value: unknown, label: string, signed = false) {
  const number = Number(value);
  const result = Math.round(number * 100);
  if (!Number.isSafeInteger(result) || (!signed && number < 0)) {
    throw Object.assign(new Error(`Enter a valid ${label}.`), { statusCode: 400 });
  }
  return result;
}

export function calculateSalesOrderAmounts(input: {
  items: ISalesOrderItem[]; discountType?: string; discountValue?: number; adjustment?: number;
  taxWithheldType?: string; taxWithheldAmount?: number;
}) {
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > 200) {
    throw Object.assign(new Error('Add between 1 and 200 order lines.'), { statusCode: 400 });
  }
  const gross = input.items.map(line => {
    if (!line || !Number.isFinite(Number(line.quantity)) || Number(line.quantity) <= 0 ||
        !Number.isFinite(Number(line.rate)) || Number(line.rate) < 0 ||
        line.taxRate == null || String(line.taxRate).trim() === '' ||
        !Number.isFinite(Number(line.taxRate)) || Number(line.taxRate) < 0 || Number(line.taxRate) > 100) {
      throw Object.assign(new Error('Enter a positive quantity, a non-negative rate and tax between 0 and 100 percent for every line.'), { statusCode: 400 });
    }
    return cents(Number(line.quantity) * Number(line.rate), 'line amount');
  });
  const subtotal = gross.reduce((sum, amount) => sum + amount, 0);
  const discountValue = Number(input.discountValue || 0);
  if (!Number.isFinite(discountValue) || discountValue < 0 || !['amount', 'percent'].includes(input.discountType || 'amount')) {
    throw Object.assign(new Error('Enter a valid order discount.'), { statusCode: 400 });
  }
  const discount = input.discountType === 'percent' ? Math.round(subtotal * discountValue / 100) : cents(discountValue, 'discount');
  if (!Number.isSafeInteger(subtotal) || !Number.isSafeInteger(discount) || discount > subtotal ||
      (input.discountType === 'percent' && discountValue > 100)) {
    throw Object.assign(new Error('The order discount must fit within the subtotal.'), { statusCode: 400 });
  }
  let cumulative = 0;
  const items = input.items.map((line, index) => {
    const before = subtotal ? Math.round(discount * cumulative / subtotal) : 0;
    cumulative += gross[index];
    const discountAmount = subtotal ? Math.round(discount * cumulative / subtotal) - before : 0;
    const taxAmount = Math.round((gross[index] - discountAmount) * Number(line.taxRate) / 100);
    if (!Number.isSafeInteger(taxAmount)) throw Object.assign(new Error('The line tax exceeds the supported amount.'), { statusCode: 400 });
    return { ...line, quantity: Number(line.quantity), rate: Number(line.rate), amount: gross[index] / 100,
      taxRate: Number(line.taxRate), discountAmount: discountAmount / 100, taxAmount: taxAmount / 100 };
  });
  const taxTotal = Math.round(items.reduce((sum, line) => sum + line.taxAmount, 0) * 100);
  const adjustment = cents(input.adjustment || 0, 'adjustment', true);
  const taxWithheldAmount = cents(input.taxWithheldAmount || 0, 'withholding');
  const withholdingType = input.taxWithheldType || 'none';
  if (!['none', 'TDS', 'TCS'].includes(withholdingType) || (withholdingType === 'none' && taxWithheldAmount !== 0)) {
    throw Object.assign(new Error('Choose the withholding type for the recorded amount.'), { statusCode: 400 });
  }
  const total = subtotal - discount + taxTotal + adjustment + (withholdingType === 'TCS' ? taxWithheldAmount : withholdingType === 'TDS' ? -taxWithheldAmount : 0);
  if (!Number.isSafeInteger(total) || total < 0) throw Object.assign(new Error('The order total must be a valid non-negative amount.'), { statusCode: 400 });
  return { items, subTotal: subtotal / 100, discount: discount / 100, taxTotal: taxTotal / 100, total: total / 100 };
}
