import TransferOrder from '../models/TransferOrder';
import mongoose, { type ClientSession } from 'mongoose';
import Item from '../models/Item';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import { scopedIdFilter, buildTenantFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from '../../books/services/accountingState';
import { CurrencyService } from '../../books/services/currencyService';
import { planInventoryCost } from './CostLayerPlan';

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
type Source = { key: string; type: string; id: string; date: Date; actorId: string };
function validateSource(orgId: string, source: Source) {
  if (!orgId || !source.actorId) throw fail('Authenticated workspace and actor are required', 401);
  if (!source.key?.trim() || source.key.length > 300 || !source.id || !source.type || !Number.isFinite(+new Date(source.date)))
    throw fail('A stable source reference and valid date are required', 400);
}
export async function recordInventoryCost(orgId: string, itemId: string, source: Source,
  input: { quantity: number; valueMinor: number; warehouseId?: string; batchNumber?: string; expiryDate?: Date; receiptLineId?: string; custody?: 'Storage' | 'Transit' | 'Quarantine'; parentMovementId?: string }, session: ClientSession) {
  validateSource(orgId, source);
  if (!Number.isFinite(input.quantity) || input.quantity <= 0 || Math.abs(input.quantity - Number(input.quantity.toFixed(9))) > 1e-10 || !Number.isSafeInteger(input.valueMinor) || input.valueMinor < 0)
    throw fail('Record positive stock quantity and an explicit nonnegative carrying value in minor units', 400);
  await lockAccountingState(orgId, session);
  if (!await Item.exists(scopedIdFilter(itemId, orgId)).session(session)) throw fail('Cost-layer item not found in this workspace', 404);
  const currency = await CurrencyService.getBaseCurrency(orgId);
  const previous = await InventoryCostLayer.findOne({ orgId, itemId, sourceKey: source.key }).session(session);
  if (previous) {
    if (previous.quantity !== input.quantity || previous.originalValueMinor !== input.valueMinor || previous.sourceId !== source.id ||
      previous.sourceType !== source.type || previous.currency !== currency || +previous.date !== +new Date(source.date) ||
      (previous.warehouseId || '') !== (input.warehouseId || '') || (previous.batchNumber || '') !== (input.batchNumber || '') || (previous.custody || 'Storage') !== (input.custody || 'Storage') || String(previous.parentMovementId || '') !== (input.parentMovementId || ''))
      throw fail('This stock receipt already has a different cost snapshot');
    return previous;
  }
  if (await InventoryCostMovement.exists({ orgId, itemId, date: { $gt: source.date } }).session(session))
    throw fail('Reconcile subsequent inventory issues before adding a backdated cost layer');
  return new InventoryCostLayer({ ...input, orgId, itemId, sourceKey: source.key, sourceId: source.id, sourceType: source.type,
    date: source.date, currency, quantity: input.quantity, remainingQty: input.quantity, originalValueMinor: input.valueMinor,
    remainingValueMinor: input.valueMinor, actorId: source.actorId }).save({ session });
}

export async function consumeInventoryCost(orgId: string, itemId: string, source: Source,
  input: { quantity: number; physicalStockBefore: number; batchNumber?: string; salesOrderId?: string; serialNumbers?: string[]; receiptPutawayId?: string }, session: ClientSession) {
  validateSource(orgId, source);
  await lockAccountingState(orgId, session);
  const item = await Item.findOne(scopedIdFilter(itemId, orgId)).session(session);
  if (!item) throw fail('Cost-layer item not found in this workspace', 404);
  const currency = await CurrencyService.getBaseCurrency(orgId);
  const previous = await InventoryCostMovement.findOne({ orgId, itemId, sourceKey: source.key }).session(session);
  if (previous) {
    if (previous.quantity !== input.quantity || previous.sourceType !== source.type || previous.sourceId !== source.id ||
      previous.currency !== currency || (previous.batchNumber || '') !== (input.batchNumber || '') ||
      (previous.salesOrderId || '') !== (input.salesOrderId || '')) throw fail('This dispatch already has a different cost snapshot');
    return previous;
  }
  const layers = await InventoryCostLayer.find({ orgId, itemId, remainingQty: { $gt: 0 } }).session(session);
  if (layers.some(layer => layer.currency !== currency)) throw fail('Reconcile cost layers outside the company base currency');
  if (layers.some(layer => layer.date > source.date)) throw fail('Reconcile backdated dispatch against subsequent receipt cost layers');
  const layerQuantity = layers.reduce((sum, layer) => sum + layer.remainingQty, 0);
  const transfers = await TransferOrder.find({ ...buildTenantFilter(orgId), status: 'In Transit', 'items.item': itemId }).session(session);
  const inTransit = transfers.flatMap(transfer => transfer.items).filter(line => String(line.item) === itemId && line.dispatchedAmountMinor !== undefined)
    .reduce((sum, line) => sum + line.quantity - (line.receivedQuantity || 0), 0);
  if (!Number.isFinite(input.physicalStockBefore) || Math.abs(layerQuantity - input.physicalStockBefore - inTransit - layers.filter(layer => layer.custody === 'Quarantine').reduce((sum, layer) => sum + layer.remainingQty, 0)) > 1e-8)
    throw fail('Reconcile physical stock with source-backed cost layers before dispatch');
  const availableLayers = layers.filter(layer => !layer.custody || layer.custody === 'Storage');
  const method = item.valuationMethod || 'FIFO';
  const plan = planInventoryCost(availableLayers.map(layer => ({ id: String(layer._id), date: layer.date, quantity: layer.quantity,
    remainingQty: layer.remainingQty, remainingValueMinor: layer.remainingValueMinor,
    batchNumber: layer.batchNumber ?? undefined, expiryDate: layer.expiryDate ?? undefined })), input.quantity, method, input.batchNumber,
    input.receiptPutawayId ? new Set(layers.filter(layer => layer.sourceKey === 'putaway:' + input.receiptPutawayId).map(layer => String(layer._id))) : undefined);
  const remaining = new Map(plan.positions.map(layer => [layer.id, layer]));
  for (const layer of availableLayers) {
    const position = remaining.get(String(layer._id))!;
    if (layer.valuationCeilingMinor != null) layer.valuationCeilingMinor = Math.round(layer.valuationCeilingMinor * position.remainingQty / layer.remainingQty);
    layer.remainingQty = position.remainingQty; layer.remainingValueMinor = position.remainingValueMinor;
    layer.revision++; await layer.save({ session });
  }
  return new InventoryCostMovement({ orgId, itemId, sourceKey: source.key, sourceId: source.id, sourceType: source.type,
    date: source.date, actorId: source.actorId, quantity: input.quantity, valueMinor: plan.issueValueMinor,
    currency, method, batchNumber: input.batchNumber, salesOrderId: input.salesOrderId, serialNumbers: input.serialNumbers,
    allocations: plan.allocations.map(line => ({ ...line, layerId: new mongoose.Types.ObjectId(line.layerId) })) }).save({ session });
}

export async function restoreInventoryCost(orgId: string, itemId: string, source: Source,
  input: { quantity: number; salesOrderId: string; warehouseId: string; batchNumber?: string; serialNumbers?: string[]; custody?: 'Storage' | 'Quarantine' }, session: ClientSession) {
  validateSource(orgId, source); await lockAccountingState(orgId, session);
  const previous = await InventoryCostLayer.findOne({ orgId, itemId, sourceKey: source.key }).session(session);
  if (previous) {
    if (previous.quantity !== input.quantity || previous.sourceId !== source.id || (previous.custody || 'Storage') !== (input.custody || 'Storage') || (previous.warehouseId || '') !== input.warehouseId || (previous.batchNumber || '') !== (input.batchNumber || '')) throw fail('Return cost snapshot differs from this retry');
    return previous;
  }
  const issues = await InventoryCostMovement.find({ orgId, itemId, salesOrderId: input.salesOrderId, sourceType: 'Shipment',
    ...(input.batchNumber ? { batchNumber: input.batchNumber } : {}),
    ...(input.serialNumbers?.length ? { serialNumbers: { $in: input.serialNumbers } } : {})
  }).sort({ date: 1, _id: 1 }).session(session);
  let quantity = input.quantity, valueMinor = 0;
  const returnAllocations: { movementId: mongoose.Types.ObjectId; quantity: number; valueMinor: number }[] = [];
  for (const issue of issues) {
    if (quantity <= 1e-9) break;
    const available = issue.quantity - (issue.returnedQuantity || 0);
    const taken = Math.min(quantity, available);
    if (taken <= 0) continue;
    const availableValue = issue.valueMinor + issue.costAdjustments.filter(entry => entry.active).reduce((sum, entry) => sum + (entry.valueMinor || 0), 0) - (issue.returnedValueMinor || 0);
    const value = taken === available ? availableValue : Math.round(availableValue * taken / available);
    issue.returnedQuantity = (issue.returnedQuantity || 0) + taken;
    issue.returnedValueMinor = (issue.returnedValueMinor || 0) + value;
    returnAllocations.push({ movementId: issue._id, quantity: taken, valueMinor: value });
    await issue.save({ session }); quantity = Number((quantity - taken).toFixed(9)); valueMinor += value;
  }
  if (quantity > 1e-9) throw fail('Reconcile the original shipment cost and previously returned quantities before restocking');
  const restored = await recordInventoryCost(orgId, itemId, source, { quantity: input.quantity, valueMinor,
    warehouseId: input.warehouseId, batchNumber: input.batchNumber, custody: input.custody }, session);
  restored.set('returnAllocations', returnAllocations); await restored.save({ session }); return restored;
}

export async function inventoryCostPosition(orgId: string, itemId: string, session?: ClientSession) {
  if (!orgId) throw fail('Authenticated workspace is required', 401);
  const layers = await InventoryCostLayer.find({ orgId, itemId }).session(session ?? null).lean();
  return { quantity: layers.reduce((sum, layer) => sum + layer.remainingQty, 0),
    valueMinor: layers.reduce((sum, layer) => sum + layer.remainingValueMinor, 0), layers };
}
