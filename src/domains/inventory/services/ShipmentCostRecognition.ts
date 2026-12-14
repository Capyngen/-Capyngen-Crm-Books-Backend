import type { ClientSession } from 'mongoose';
import InventoryCostMovement from '../models/InventoryCostMovement';
import InventoryCostRecognition from '../models/InventoryCostRecognition';
import { lockAccountingState } from '../../books/services/accountingState';
import { CurrencyService } from '../../books/services/currencyService';
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });

export async function recognizeShipmentCost(orgId: string, invoiceId: string, shipmentId: string,
  items: { item?: unknown; quantity: number }[], session: ClientSession) {
  await lockAccountingState(orgId, session);
  const previous = await InventoryCostRecognition.findOne({ orgId, invoiceId }).session(session);
  if (previous) {
    if (previous.status !== 'Posted') throw fail('A reversed cost posting cannot be republished');
    return previous;
  }
  const currency = await CurrencyService.getBaseCurrency(orgId);
  const issues = await InventoryCostMovement.find({ orgId, sourceType: 'Shipment', sourceId: shipmentId }).sort({ date: 1, _id: 1 }).session(session);
  const recognized = await InventoryCostRecognition.find({ orgId, shipmentId, status: 'Posted' }).session(session);
  const usage = new Map<string, { quantity: number; valueMinor: number }>();
  for (const record of recognized) for (const allocation of record.allocations) {
    const id = String(allocation.movementId), used = usage.get(id) || { quantity: 0, valueMinor: 0 };
    used.quantity += allocation.quantity || 0; used.valueMinor += allocation.valueMinor || 0; usage.set(id, used);
  }
  for (const record of recognized) for (const adjustment of record.costAdjustments.filter(entry => entry.active)) {
    const used = usage.get(String(adjustment.movementId)); if (used) used.valueMinor += adjustment.valueMinor || 0;
  }
  for (const record of recognized) for (const returned of record.returns.filter(row => row.active)) {
    const position = usage.get(String(returned.movementId));
    if (position) { position.quantity -= returned.quantity || 0; position.valueMinor -= returned.valueMinor || 0; }
  }
  const allocations = [];
  const requested = new Map<string, number>();
  for (const item of items) requested.set(String(item.item), (requested.get(String(item.item)) || 0) + item.quantity);
  for (const [itemId, quantity] of requested) {
    let needed = quantity;
    for (const issue of issues.filter(movement => String(movement.itemId) === itemId)) {
      if (issue.currency !== currency) throw fail('Reconcile shipment cost outside company base currency');
      const used = usage.get(String(issue._id)) || { quantity: 0, valueMinor: 0 };
      const available = Number((issue.quantity - (issue.returnedQuantity || 0) - used.quantity).toFixed(9));
      const effectiveValue = issue.valueMinor + issue.costAdjustments.filter(entry => entry.active).reduce((sum, entry) => sum + (entry.valueMinor || 0), 0);
      const availableValue = effectiveValue - (issue.returnedValueMinor || 0) - used.valueMinor;
      if (available < -1e-9 || availableValue < 0) throw fail('Reconcile shipment cost and return recognition');
      if (needed <= 1e-9 || available <= 0) continue;
      const taken = Math.min(needed, available), valueMinor = taken === available ? availableValue : Math.round(availableValue * taken / available);
      allocations.push({ movementId: issue._id, itemId: issue.itemId, quantity: taken, valueMinor });
      needed = Number((needed - taken).toFixed(9));
    }
    if (needed > 1e-9) throw fail('Reconcile original shipment carrying cost before issuing this invoice');
  }
  return new InventoryCostRecognition({ orgId, invoiceId, shipmentId, currency,
    valueMinor: allocations.reduce((sum, line) => sum + line.valueMinor, 0), allocations }).save({ session });
}
