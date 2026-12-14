import type { ClientSession } from 'mongoose';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import Bill from '../../inventory/models/Bill';
import PurchaseOrder from '../../inventory/models/PurchaseOrder';
import type { ReceiptLine } from '../../inventory/services/PurchaseReceivingService';
import { receiptError } from '../../inventory/services/receiptError';
import { activeBillStatuses } from './PurchaseBillMatchingService';
import { postPurchaseMatch, purchaseAmountMinor } from './PurchaseMatchLedger';

export async function getSupplierReturnBilling(orgId: string, poId: string, poNumber: string, session?: ClientSession, lock = false) {
  if (lock) {
    const po = await PurchaseOrder.findOneAndUpdate(
      scopedIdFilter(poId, orgId), { $inc: { billRevision: 1 } }, { session, returnDocument: 'after' }
    );
    if (!po) throw receiptError('The linked purchase order is unavailable');
  }
  const bills = await Bill.find({
    $and: [buildTenantFilter(orgId), {
      $or: [{ purchaseOrderId: poId }, { purchaseOrderId: null, orderNumber: poNumber }],
      status: { $ne: 'Void' }
    }]
  }).select('matchedReceiptBill status lineItems').session(session ?? null).lean();
  const claimed = new Map<string, { quantity: number; amount: number; source?: number }>();
  for (const bill of bills) {
    if (!activeBillStatuses.includes(bill.status) && bill.status !== 'Draft') continue;
    for (const line of bill.lineItems) {
      if (!line.receiptLineId) continue;
      const used = claimed.get(line.receiptLineId) || { quantity: 0, amount: 0 };
      used.quantity += line.quantity;
      used.amount += line.matchedAmountMinor ?? 0;
      used.source = (used.source || 0) + (line.matchedSourceMinor ?? Math.round(line.amount * 100));
      claimed.set(line.receiptLineId, used);
    }
  }
  return { claimed, hasLegacyBill: bills.some(bill => !bill.matchedReceiptBill) };
}

export function remainingUnbilledForReturn(line: ReceiptLine, billing: Awaited<ReturnType<typeof getSupplierReturnBilling>>) {
  if (billing.hasLegacyBill) return 0;
  return Math.max(0, line.accepted - ((line.returnedFromStock || 0) - (line.returnedBilledFromStock || 0)) - (billing.claimed.get(line.lineId)?.quantity || 0));
}

export function applyUnbilledReturn(line: ReceiptLine, quantity: number, accrued: boolean,
  billing: Awaited<ReturnType<typeof getSupplierReturnBilling>>) {
  const remaining = remainingUnbilledForReturn(line, billing);
  if (quantity - remaining > 1e-10) {
    throw receiptError('Return quantity exceeds the unbilled quantity. Invoiced goods require a linked supplier credit.');
  }
  let amount = 0;
  if (accrued) {
    const available = Number(line.accruedAmountMinor) - (line.returnedAccrualMinor || 0) - (billing.claimed.get(line.lineId)?.amount || 0);
    if (!Number.isSafeInteger(available) || available < 0) throw receiptError('Reconcile the GRN accrual before dispatch');
    amount = Math.abs(remaining - quantity) <= 1e-10 ? available : Math.min(available, Math.round(available * quantity / remaining));
    line.returnedAccrualMinor = (line.returnedAccrualMinor || 0) + amount;
  }
  if (line.costSourceMinor !== undefined && accrued) {
    const availableNative = line.costSourceMinor - (line.returnedSourceMinor || 0) - (billing.claimed.get(line.lineId)?.source || 0);
    const outstandingNativeQuantity = remaining;
    line.returnedSourceMinor = (line.returnedSourceMinor || 0) + (Math.abs(quantity - outstandingNativeQuantity) < 1e-9 ? availableNative : Math.round(availableNative * quantity / outstandingNativeQuantity));
  }
  line.returnedFromStock = Number(((line.returnedFromStock || 0) + quantity).toFixed(9));
  return amount;
}

export async function postSupplierReturnAccrual(orgId: string, id: string, number: string, date: Date, amount: number, session: ClientSession) {
  await postPurchaseMatch(orgId, {
    id, number, type: 'PurchaseReceiptReturn', date,
    lines: [{ account: 'grni', debit: amount }, { account: 'inventory', credit: amount }]
  }, session);
}
