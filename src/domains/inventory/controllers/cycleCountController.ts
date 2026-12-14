import mongoose from 'mongoose';
import type { Request, Response, NextFunction } from 'express';
import CycleCount from '../models/CycleCount';
import Item, { type IItem } from '../models/Item';
import InventoryAdjustment from '../models/InventoryAdjustment';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { activeTransferWarehouse, assertActiveStorageBin, binStock } from '../services/WarehouseTransferService';
import { lockAccountingState } from '../../books/services/accountingState';
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const scope = (req: Request) => String((req as any).org?._id || '');
function visible(record: any) {
  const data = record.toObject ? record.toObject() : record;
  if (data.isBlindCount && ['Draft', 'In Progress'].includes(data.status)) data.lines = data.lines.map((line: any) => ({ ...line, systemQuantity: null, varianceQuantity: null, unitCost: null, varianceValue: null }));
  return data;
}
export const getCycleCounts = async (req: Request, res: Response, next: NextFunction) => {
  try { const docs = await CycleCount.find(buildTenantFilter(req)).populate({ path: 'warehouseId', match: buildTenantFilter(req), select: 'name code' }).sort({ createdAt: -1 }); res.json({ success: true, data: docs.map(visible) }); } catch (error) { next(error); }
};
export const getCycleCountById = async (req: Request, res: Response, next: NextFunction) => {
  try { const doc = await CycleCount.findOne(scopedIdFilter(String(req.params.id), req)).populate({ path: 'warehouseId', match: buildTenantFilter(req), select: 'name code' }).populate({ path: 'lines.item', match: buildTenantFilter(req), select: 'name sku unit' });
    if (!doc) throw fail('Cycle count not found', 404); res.json({ success: true, data: visible(doc) });
  } catch (error) { next(error); }
};
export const createCycleCount = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = scope(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null; if (!actor) throw fail('Verified actor is required', 401);
    const warehouse = await activeTransferWarehouse(orgId, req.body.warehouseId);
    const items: IItem[] = await Item.find({ ...buildTenantFilter(orgId), type: 'goods', ...(Array.isArray(req.body.lines) && req.body.lines.length ? { _id: { $in: req.body.lines.map((row: any) => row.item?._id || row.item || row.itemId) } } : { 'warehouseStock.warehouse': warehouse._id }) });
    const selected = req.body.lines || [];
    const lines = items.flatMap(item => {
      const locations = selected.length ? selected.filter((row: any) => String(row.item?._id || row.item || row.itemId) === String(item._id)).map((row: any) => String(row.bin || '')) : (item.warehouseStock || []).filter(row => String(row.warehouse) === String(warehouse._id)).map(row => row.bin || '');
      return [...new Set<string>(locations)].map(bin => { assertActiveStorageBin(warehouse, bin); const stock = binStock(item, String(warehouse._id), bin)?.stockOnHand || 0;
        return { item: item._id, itemName: item.name, sku: item.sku, bin, systemQuantity: stock, countedQuantity: 0, varianceQuantity: 0, unitCost: null, varianceValue: null, countRecorded: false }; });
    });
    if (!lines.length || lines.length > 1000) throw fail('Select between 1 and 1000 actual item/bin count positions', 400);
    const id = new mongoose.Types.ObjectId();
    const doc = await new CycleCount({ _id: id, orgId, companyId: orgId, countNumber: req.body.countNumber || 'CC-' + String(id).slice(-12).toUpperCase(), date: req.body.date || new Date(),
      warehouseId: warehouse._id, countType: req.body.countType || 'Spot Count', isBlindCount: req.body.isBlindCount !== false, assignedTo: req.body.assignedTo, notes: req.body.notes, status: 'In Progress', lines }).save();
    res.status(201).json({ success: true, data: visible(doc) });
  } catch (error) { next(error); }
};
export const submitCountResults = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = scope(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null; if (!actor) throw fail('Verified counter is required', 401);
    const doc = await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const count = await CycleCount.findOne(scopedIdFilter(String(req.params.id), orgId)).session(session);
      if (!count || !['Draft', 'In Progress', 'Under Review'].includes(count.status) || count.adjustmentId) throw fail('Select an open count without a linked adjustment');
      const results = req.body.counts;
      if (!Array.isArray(results) || results.length !== count.lines.length) throw fail('Record an explicit physical count for every item/bin, including actual zero counts', 400);
      const seen = new Set<string>();
      for (const result of results) {
        const itemId = String(result.itemId || result.item || ''), matches = count.lines.filter((line: any) => String(line.item) === itemId);
        const bin = result.bin === undefined && matches.length === 1 ? matches[0].bin : String(result.bin || '');
        const key = itemId + ':' + bin, line = matches.find((row: any) => row.bin === bin);
        if (!line || seen.has(key) || typeof result.countedQuantity !== 'number' || !Number.isFinite(result.countedQuantity) || result.countedQuantity < 0 || Math.abs(result.countedQuantity - Number(result.countedQuantity.toFixed(9))) > 1e-10) throw fail('Record each actual item/bin once with a nonnegative physical quantity', 400);
        seen.add(key); line.countedQuantity = result.countedQuantity; line.varianceQuantity = Number((line.countedQuantity - line.systemQuantity).toFixed(9)); (line as any).countRecorded = true;
      }
      count.status = 'Under Review'; count.countedBy = actor.id; return count.save({ session });
    }); res.json({ success: true, data: visible(doc), message: 'Physical counts saved for review. No stock or journal was posted.' });
  } catch (error) { next(error); }
};
export const reconcileCycleCount = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = scope(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null; if (!actor) throw fail('Verified reviewer is required', 401);
    const result = await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const count = await CycleCount.findOne(scopedIdFilter(String(req.params.id), orgId)).session(session);
      if (!count) throw fail('Cycle count not found', 404);
      if (count.status === 'Reconciled') return { count, adjustmentId: count.adjustmentId };
      if (count.status !== 'Under Review' || count.lines.some((line: any) => line.countRecorded !== true)) throw fail('Submit all actual item/bin counts before reconciliation');
      if (count.adjustmentId) {
        const existing = await InventoryAdjustment.findOne(scopedIdFilter(String(count.adjustmentId), orgId)).session(session);
        if (existing) return { count, adjustmentId: existing._id };
      }
      for (const line of count.lines) {
        const item: IItem | null = await Item.findOne(scopedIdFilter(String(line.item), orgId)).session(session);
        if (!item || Math.abs((binStock(item, String(count.warehouseId), line.bin || '')?.stockOnHand || 0) - line.systemQuantity) > 1e-8) throw fail('Stock moved after the count snapshot. Record a fresh count before adjusting this position');
      }
      const variances = count.lines.filter((line: any) => line.varianceQuantity !== 0);
      if (!variances.length) { count.status = 'Reconciled'; count.reconciledAt = new Date(); count.reconciledBy = actor.id; await count.save({ session }); return { count, adjustmentId: null }; }
      const id = new mongoose.Types.ObjectId();
      const adjustment = await new InventoryAdjustment({ _id: id, orgId, companyId: orgId, requestId: 'cycle-count:' + count._id, referenceNumber: 'ADJ-' + String(id).slice(-12).toUpperCase(),
        date: new Date(), warehouseId: count.warehouseId, reason: 'Physical count ' + count.countNumber, description: 'Review source carrying values and tracking before submitting this count adjustment.',
        mode: 'quantity', status: 'Draft', approvalStatus: 'Draft', account: req.body.account || 'Stock count discrepancy', createdBy: actor.id,
        items: variances.map((line: any) => ({ item: line.item, warehouse: count.warehouseId, bin: line.bin, currentStock: line.systemQuantity, quantityAdjusted: line.varianceQuantity, valueAdjusted: 0, costReviewed: false })), totalValue: 0 }).save({ session });
      count.adjustmentId = id; await count.save({ session }); return { count, adjustmentId: adjustment._id };
    }); res.json({ success: true, data: visible(result.count), adjustmentId: result.adjustmentId, message: result.count.status === 'Reconciled' ? 'Zero-variance count reconciled.' : 'Reviewed adjustment draft created. Complete its source costs/tracking and submit it; reconciliation finishes after posting.' });
  } catch (error) { next(error); }
};
