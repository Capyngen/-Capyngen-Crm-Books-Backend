import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import Item, { type IItem } from '../models/Item';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import TransferOrder from '../models/TransferOrder';
import { scopedIdFilter, buildTenantFilter } from '../../../core/utils/tenantFilter';
import { CurrencyService } from '../../books/services/currencyService';
import { lockAccountingState } from '../../books/services/accountingState';
import { currentItemStock } from './WarehouseTransferService';
import { recordInventoryCost } from './InventoryCostService';

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const snapshot = (item: IItem) => createHash('sha256').update(JSON.stringify([String(item._id), currentItemStock(item), item.updatedAt,
  item.trackingType, item.valuationMethod, item.batches, item.serialNumbers, item.warehouseStock])).digest('hex');
async function position(orgId: string, itemId: string, session?: ClientSession) {
  const item: IItem | null = await Item.findOne(scopedIdFilter(itemId, orgId)).session(session || null);
  if (!item || item.type !== 'goods') throw fail('Stock item not found', 404);
  const quantity = currentItemStock(item);
  if (!Number.isFinite(quantity) || quantity <= 0) throw fail('Select an item with actual positive physical stock');
  if (await TransferOrder.exists({ ...buildTenantFilter(orgId), status: 'In Transit', 'items.item': item._id }).session(session || null))
    throw fail('Reconcile in-transit transfers before establishing historical carrying cost');
  const layers = await InventoryCostLayer.find({ orgId, itemId }).session(session || null).lean();
  if (layers.length || await InventoryCostMovement.exists({ orgId, itemId }).session(session || null)) throw fail('This item already has source-backed cost history; use a reviewed subsequent cost correction');
  const currency = await CurrencyService.getBaseCurrency(orgId);
  const groups = item.trackingType === 'Batch' ? [...new Set((item.batches || []).map(batch => batch.batchNo))].map(batchNumber => ({
    batchNumber, quantity: (item.batches || []).filter(batch => batch.batchNo === batchNumber).reduce((sum, batch) => sum + batch.quantity, 0),
    expiries: [...new Set((item.batches || []).filter(batch => batch.batchNo === batchNumber).map(batch => batch.expiryDate || ''))],
  })).filter(group => group.quantity > 0) : [{ batchNumber: '', quantity, expiries: [''] }];
  if (Math.abs(groups.reduce((sum, group) => sum + group.quantity, 0) - quantity) > 1e-8 || groups.some(group => group.expiries.length > 1)) throw fail('Reconcile batch quantities and expiry before establishing carrying cost');
  return { item, quantity, currency, version: snapshot(item), groups };
}
export async function previewHistoricalStockCost(orgId: string, itemId: string) {
  const { item, ...result } = await position(orgId, itemId);
  return { ...result, itemId: String(item._id), name: item.name, sku: item.sku,
    groups: result.groups.map(group => ({ batchNumber: group.batchNumber, quantity: group.quantity, expiryDate: group.expiries[0] || null })) };
}
export async function establishHistoricalStockCost(orgId: string, itemId: string, actorId: string, input: any) {
  if (!orgId || !actorId || typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200 || typeof input.evidenceReference !== 'string' || !input.evidenceReference.trim() || input.evidenceReference.length > 1000 || !Array.isArray(input.groups))
    throw fail('Verified actor, request ID, reviewed cost groups and evidence reference are required', 400);
  const fingerprint = createHash('sha256').update(JSON.stringify([input.version, input.groups, input.evidenceReference])).digest('hex');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const previous = await mongoose.connection.collection('historicalstockcostreviews').findOne({ orgId, itemId, requestId: input.requestId }, { session });
    if (previous) { if (previous.fingerprint !== fingerprint) throw fail('Request ID belongs to a different stock cost review'); return previous; }
    const state = await position(orgId, itemId, session);
    if (state.version !== input.version || input.groups.length !== state.groups.length) throw fail('Stock changed; refresh and review the current quantities');
    const selected = new Map<string, number>();
    for (const row of input.groups) {
      const batch = String(row.batchNumber || ''), valueMinor = Math.round(row.amount * 100);
      if (selected.has(batch) || typeof row.amount !== 'number' || row.amount < 0 || !Number.isSafeInteger(valueMinor) || Math.abs(row.amount * 100 - valueMinor) > 1e-6) throw fail('Enter each batch once with an explicit nonnegative two-decimal carrying value', 400);
      selected.set(batch, valueMinor);
    }
    const id = new mongoose.Types.ObjectId(), date = new Date(), layerIds = [];
    for (const [index, group] of state.groups.entries()) {
      const valueMinor = selected.get(group.batchNumber);
      if (valueMinor === undefined) throw fail('Provide the reviewed carrying value for each physical stock group', 400);
      const layer = await recordInventoryCost(orgId, itemId, { key: 'historical-cost:' + id + ':' + index, type: 'HistoricalStockReview', id: String(id), date, actorId },
        { quantity: group.quantity, valueMinor, batchNumber: group.batchNumber || undefined, expiryDate: group.expiries[0] ? new Date(group.expiries[0]) : undefined }, session);
      layerIds.push(String(layer._id));
    }
    const review = { _id: id, orgId, itemId, requestId: input.requestId, fingerprint, actorId, date, currency: state.currency,
      quantity: state.quantity, groups: input.groups, evidenceReference: input.evidenceReference.trim(), layerIds, accountingStatus: 'Pending reconciliation' };
    await mongoose.connection.collection('historicalstockcostreviews').insertOne(review, { session });
    return review;
  });
}
