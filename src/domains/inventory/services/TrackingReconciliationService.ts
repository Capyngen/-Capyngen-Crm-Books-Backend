import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import Item, { type IItem } from '../models/Item';
import InboundSerial from '../models/InboundSerial';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from '../../books/services/accountingState';
import { activeTransferWarehouse, assertActiveStorageBin, currentItemStock } from './WarehouseTransferService';
import { serialKey } from './InboundSerialService';
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const hash = (input: unknown) => createHash('sha256').update(JSON.stringify(input)).digest('hex');
async function position(orgId: string, itemId: string, session?: ClientSession) {
  const item: IItem | null = await Item.findOne(scopedIdFilter(itemId, orgId)).session(session || null);
  if (!item || !['Serial', 'Batch'].includes(item.trackingType || '')) throw fail('Select an actual serial/batch stock item', 404);
  const layers = await InventoryCostLayer.find({ orgId, itemId, remainingQty: { $gt: 0 } }).session(session || null).lean();
  const bins = (item.warehouseStock || []).map(row => ({ warehouse: String(row.warehouse), bin: row.bin || '', quantity: row.stockOnHand, committed: row.committedStock || 0 }));
  if (bins.some(row => !Number.isFinite(row.quantity) || row.quantity < 0) || Math.abs(bins.reduce((sum, row) => sum + row.quantity, 0) - currentItemStock(item)) > 1e-8) throw fail('Reconcile physical warehouse/bin quantities before tracking labels');
  const histories = await mongoose.connection.collection('trackingreconciliationreviews').find({ orgId, itemId }, { session }).sort({ date: -1 }).toArray();
  return { item, layers, bins, histories, version: hash([item.updatedAt, item.serialNumbers, item.batches, bins, layers]) };
}
export async function previewTrackingReconciliation(orgId: string, itemId: string) {
  const { item, ...result } = await position(orgId, itemId);
  return { ...result, itemId, name: item.name, trackingType: item.trackingType, serials: item.serialNumbers, batches: item.batches };
}
export async function reconcileTracking(orgId: string, itemId: string, actorId: string, input: any) {
  if (!orgId || !actorId || typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200 || typeof input.evidence !== 'string' || !input.evidence.trim() || input.evidence.length > 1000 || !Array.isArray(input.rows) || input.rows.length > 10000) throw fail('Verified actor, request ID, actual tracking rows and evidence are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const id = new mongoose.Types.ObjectId(hash([orgId, itemId, input.requestId]).slice(0, 24)), fingerprint = hash(input);
    const prior = await mongoose.connection.collection('trackingreconciliationreviews').findOne({ _id: id, orgId }, { session });
    if (prior) { if (prior.fingerprint !== fingerprint) throw fail('This request ID belongs to another tracking review'); return prior; }
    const { item, layers, bins, version } = await position(orgId, itemId, session);
    if (input.version !== version) throw fail('Stock or tracking changed; refresh the physical review');
    if (bins.some(row => row.committed) || item.serialNumbers?.some(row => ['Committed', 'In Transit'].includes(row.status)) || item.batches?.some(row => row.committedQuantity || row.status === 'Quarantine') || layers.some(row => ['Transit', 'Quarantine'].includes(row.custody || ''))) throw fail('Resolve committed, transit and quarantined custody through its source workflow before reconciling storage labels');
    const seen = new Set<string>(), actual = new Map<string, number>();
    const rows: any[] = [];
    for (const row of input.rows) {
      if (!row || typeof row.warehouse !== 'string' || typeof row.bin !== 'string') throw fail('Record an actual warehouse and bin for every tracking row', 400);
      const warehouse = await activeTransferWarehouse(orgId, row.warehouse, session); assertActiveStorageBin(warehouse, row.bin);
      const binKey = row.warehouse + ':' + row.bin;
      if (!bins.some(bin => bin.warehouse === row.warehouse && bin.bin === row.bin)) throw fail('Tracking cannot introduce an uncounted stock location');
      if (item.trackingType === 'Serial') {
        if (typeof row.serialNo !== 'string' || !row.serialNo.trim() || row.serialNo.length > 150 || seen.has(serialKey(row.serialNo))) throw fail('Record each actual serial once', 400);
        const key = serialKey(row.serialNo); seen.add(key);
        if (item.serialNumbers?.some(old => serialKey(old.serialNo) === key && old.status !== 'Available') || await InboundSerial.exists({ orgId, itemId, serialKey: key, status: { $ne: 'Stored' } }).session(session)) throw fail('Serial belongs to a historical or pending custody record');
        rows.push({ serialNo: row.serialNo.trim(), warehouse: row.warehouse, bin: row.bin, status: 'Available', addedDate: new Date().toISOString() });
        actual.set(binKey, (actual.get(binKey) || 0) + 1);
      } else {
        const key = binKey + ':' + (typeof row.batchNo === 'string' ? row.batchNo.trim() : '');
        if (typeof row.batchNo !== 'string' || !row.batchNo.trim() || row.batchNo.length > 150 || seen.has(key) || typeof row.quantity !== 'number' || !Number.isFinite(row.quantity) || row.quantity <= 0 || Math.abs(row.quantity - Number(row.quantity.toFixed(9))) > 1e-10) throw fail('Record each actual batch/location once with a positive quantity', 400);
        seen.add(key);
        for (const value of [row.expiryDate, row.mfgDate]) if (value && (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || (!Number.isFinite(+new Date(value)) || new Date(value).toISOString().slice(0, 10) !== value))) throw fail('Record valid actual batch dates', 400);
        if (row.expiryDate && row.mfgDate && row.expiryDate < row.mfgDate) throw fail('Expiry cannot precede manufacture');
        rows.push({ batchNo: row.batchNo.trim(), warehouse: row.warehouse, bin: row.bin, quantity: row.quantity, mfgDate: row.mfgDate, expiryDate: row.expiryDate, status: row.expiryDate && row.expiryDate < new Date().toISOString().slice(0, 10) ? 'Expired' : 'Active', committedQuantity: 0 });
        actual.set(binKey, (actual.get(binKey) || 0) + row.quantity);
      }
    }
    if (bins.some(bin => Math.abs((actual.get(bin.warehouse + ':' + bin.bin) || 0) - bin.quantity) > 1e-8)) throw fail('Reviewed labels must exactly cover actual stock in each bin; use stock adjustments to change quantity');
    for (const batchNo of new Set(rows.filter(row => row.batchNo).map(row => row.batchNo))) if (new Set(rows.filter(row => row.batchNo === batchNo).map(row => JSON.stringify([row.mfgDate || '', row.expiryDate || '']))).size > 1) throw fail('The same actual batch must have consistent manufacture and expiry dates across bins');
    const layerHistory = layers.map(layer => ({ ...layer }));
    if (input.layerAssignments !== undefined) {
      if (item.trackingType !== 'Batch' || !Array.isArray(input.layerAssignments) || input.layerAssignments.length !== layers.length || new Set(input.layerAssignments.map((row: any) => row?.layerId)).size !== layers.length) throw fail('Review each actual remaining layer exactly once before correcting legacy batch provenance');
      for (const assignment of input.layerAssignments) {
        const layer = layers.find(row => String(row._id) === assignment?.layerId), selected = rows.filter(row => row.batchNo === assignment?.batchNumber);
        if (!layer || !selected.length || new Set(selected.map(row => row.expiryDate || '')).size !== 1) throw fail('Assign actual existing layers to observed batch labels and dates');
        const expiry = selected[0].expiryDate || undefined;
        if (layer.batchNumber !== assignment.batchNumber || (layer.expiryDate?.toISOString().slice(0, 10) || undefined) !== expiry) {
          if (Math.abs(layer.remainingQty - layer.quantity) > 1e-8 || await InventoryCostMovement.exists({ orgId, 'allocations.layerId': layer._id }).session(session)) throw fail('Correct consumed batch provenance through its original source workflow before relabelling the remainder');
          await InventoryCostLayer.updateOne({ _id: layer._id, orgId, revision: layer.revision }, { $set: { batchNumber: assignment.batchNumber, expiryDate: expiry ? new Date(expiry) : null }, $inc: { revision: 1 } }, { session });
          layer.batchNumber = assignment.batchNumber; layer.expiryDate = expiry ? new Date(expiry) : null;
        }
      }
    }
    if (item.trackingType === 'Batch' && layers.length) {
      const batchNos = new Set(rows.map(row => row.batchNo));
      if (layers.some(layer => !layer.batchNumber || !batchNos.has(layer.batchNumber))) throw fail('Existing cost provenance names a different batch; reconcile source documents before relabelling it');
      for (const batchNo of batchNos) {
        const selected = rows.filter(row => row.batchNo === batchNo), quantity = selected.reduce((sum, row) => sum + row.quantity, 0), costed = layers.filter(layer => layer.batchNumber === batchNo);
        if (Math.abs(costed.reduce((sum, layer) => sum + layer.remainingQty, 0) - quantity) > 1e-8 || new Set(selected.map(row => row.expiryDate || '')).size !== 1 || costed.some(layer => (layer.expiryDate?.toISOString().slice(0, 10) || '') !== (selected[0].expiryDate || ''))) throw fail('Batch quantities/expiry must agree with existing carrying-cost provenance');
      }
    }
    const before = { serials: item.toObject().serialNumbers, batches: item.toObject().batches, layers: layerHistory };
    if (item.trackingType === 'Serial') item.set('serialNumbers', [...(item.serialNumbers || []).filter(row => row.status !== 'Available'), ...rows]);
    else item.set('batches', rows);
    await item.save({ session });
    const review = { _id: id, orgId, itemId, actorId, date: new Date(), requestId: input.requestId, fingerprint, version, evidence: input.evidence.trim(), before, after: rows, layerAssignments: input.layerAssignments || [], physicalQuantity: currentItemStock(item) };
    await mongoose.connection.collection('trackingreconciliationreviews').insertOne(review, { session });
    return review;
  });
}
