import type { IPurchaseOrder } from '../models/PurchaseOrder';
import type { ReceiptLine } from './PurchaseReceivingService';
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });

export function receiptCostSnapshots(po: IPurchaseOrder, lines: ReceiptLine[], currency: string, exchangeRate: number, previousAccepted = new Map<string, number>()) {
  if (!/^[A-Z]{3}$/.test(currency) || !Number.isFinite(exchangeRate) || exchangeRate <= 0) throw fail('Record the company currency and receipt exchange rate');
  const subtotalMinor = Math.round(po.lineItems.reduce((sum, line) => sum + line.amount, 0) * 100);
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0 || Math.abs(subtotalMinor - Math.round(po.subTotal * 100)) > 0)
    throw fail('Reconcile purchase order line values and subtotal before inspecting the receipt');
  const discountMinor = Math.round((po.discountType === 'percent' ? po.subTotal * po.discount / 100 : po.discount || 0) * 100);
  if (!Number.isSafeInteger(discountMinor) || discountMinor < 0 || discountMinor > subtotalMinor) throw fail('Reconcile the purchase order discount');
  let discountLeft = discountMinor, basisLeft = subtotalMinor;
  const discounts = new Map<string, number>();
  let adjustmentLeft = Math.round((po.adjustment || 0) * 100), adjustmentBasis = subtotalMinor;
  const adjustments = new Map<string, number>();
  for (const [index, line] of po.lineItems.entries()) {
    const amount = Math.round(line.amount * 100);
    if (!Number.isFinite(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.rate) || line.rate < 0 || Math.round(line.rate * line.quantity * 100) !== amount || !Number.isSafeInteger(amount) || amount < 0) throw fail('Reconcile the purchase order quantity and carrying cost');
    const allocated = index === po.lineItems.length - 1 ? discountLeft : basisLeft ? Math.round(discountLeft * amount / basisLeft) : 0;
    discounts.set(String((line as any)._id), allocated); discountLeft -= allocated; basisLeft -= amount;
    const adjustment = index === po.lineItems.length - 1 ? adjustmentLeft : adjustmentBasis ? Math.round(adjustmentLeft * amount / adjustmentBasis) : 0;
    adjustments.set(String((line as any)._id), adjustment); adjustmentLeft -= adjustment; adjustmentBasis -= amount;
  }
  return lines.map(line => {
    const source = po.lineItems.find(entry => String((entry as any)._id) === line.purchaseOrderLineId);
    if (!source || String(source.itemId) !== String(line.itemId) || source.rate !== line.unitPrice) throw fail('Receipt price snapshot no longer matches its purchase order line');
    const netMinor = Math.round(source.amount * 100) - (discounts.get(line.purchaseOrderLineId) || 0) + (adjustments.get(line.purchaseOrderLineId) || 0);
    const prior = previousAccepted.get(line.purchaseOrderLineId) || 0;
    if (!Number.isFinite(prior) || prior < 0 || prior + line.accepted > source.quantity + 1e-8 || netMinor < 0) throw fail('Reconcile cumulative accepted quantities and commercial adjustments');
    const costSourceMinor = Math.round(netMinor * (prior + line.accepted) / source.quantity) - Math.round(netMinor * prior / source.quantity);
    const costBaseMinor = Math.round(costSourceMinor * exchangeRate);
    previousAccepted.set(line.purchaseOrderLineId, prior + line.accepted);
    if (!Number.isSafeInteger(costBaseMinor) || costBaseMinor < 0) throw fail('Receipt carrying cost exceeds the supported range');
    return { ...line, costSourceMinor, costSourceCurrency: po.currency, costBaseMinor, costCurrency: currency, costExchangeRate: exchangeRate };
  });
}
