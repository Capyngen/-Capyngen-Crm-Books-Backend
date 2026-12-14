import mongoose from 'mongoose';
import SalesReturn from '../models/SalesReturn';
import Item, { type IItem } from '../models/Item';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import StockLedger from '../models/StockLedger';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from '../../books/services/accountingState';
import { activeTransferWarehouse, assertActiveStorageBin, addToBin, currentItemStock, setItemStock } from './WarehouseTransferService';
import type { WarehouseActor } from './RejectedReceiptCustody';

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export async function disposeHeldReturn(orgId: string, id: string, actor: WarehouseActor, input: any) {
  if (!orgId || !actor.userId || !['Release', 'WriteOff'].includes(input.action) || typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200 ||
      !mongoose.isValidObjectId(input.costLayerId) || typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 500)
    throw fail('Select held stock, disposition, stable request ID and a reason', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const record = await SalesReturn.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!record?.receivedAt) throw fail('Receive and inspect the return first');
    const history = (record.get('dispositions') || []) as any[];
    const previous = history.find(row => row.requestId === input.requestId);
    if (previous) {
      if (previous.costLayerId !== input.costLayerId || previous.action !== input.action || previous.reason !== input.reason.trim() || (previous.bin || '') !== (input.bin || '')) throw fail('This request ID belongs to a different disposition');
      return record;
    }
    const layer = await InventoryCostLayer.findOne({ _id: input.costLayerId, orgId, sourceId: id, sourceType: 'CustomerReturn', custody: 'Quarantine', remainingQty: { $gt: 0 } }).session(session);
    if (!layer || layer.remainingQty !== layer.quantity) throw fail('Select untouched held stock from this return');
    const item: IItem | null = await Item.findOne(scopedIdFilter(String(layer.itemId), orgId)).session(session);
    if (!item) throw fail('Returned item is unavailable', 404);
    const date = new Date(), quantity = layer.remainingQty, valueMinor = layer.remainingValueMinor;
    const inspections = [...(record.get('serialInspection') || []), ...(record.get('lineInspection') || [])] as any[];
    const inspection = inspections.find(row => row.costLayerId === String(layer._id));
    if (!inspection) throw fail('Reconcile the saved inspection carrying-cost reference');
    const bin = typeof input.bin === 'string' ? input.bin.trim() : '';
    if (input.action === 'Release') {
      const warehouse = await activeTransferWarehouse(orgId, String(layer.warehouseId), session);
      assertActiveStorageBin(warehouse, bin);
      if (item.trackingType === 'Serial') {
        const serial = item.serialNumbers?.find(row => row.serialNo === inspection.serial && row.status === 'Damaged' && row.warehouse === layer.warehouseId);
        if (!serial || quantity !== 1) throw fail('Reconcile held serial custody before release');
        serial.status = 'Available'; serial.bin = bin;
      }
      if (item.trackingType === 'Batch') {
        const sources = item.batches?.filter(row => row.batchNo === layer.batchNumber) || [];
        const expiry = sources[0]?.expiryDate;
        if (!sources.length || new Set(sources.map(row => row.expiryDate || '')).size !== 1 || (expiry && new Date(expiry) < date)) throw fail('Reconcile batch expiry before releasing held stock');
        const target = sources.find(row => row.warehouse === layer.warehouseId && (row.bin || '') === bin && row.status === 'Active');
        if (target) target.quantity += quantity;
        else item.batches!.push({ batchNo: layer.batchNumber!, warehouse: layer.warehouseId!, bin, quantity, status: 'Active', expiryDate: expiry, mfgDate: sources[0].mfgDate });
      }
      addToBin(item, String(warehouse._id), warehouse.name, bin, quantity);
      setItemStock(item, currentItemStock(item) + quantity);
      layer.custody = 'Storage'; layer.revision++;
      await item.save({ session });
    } else {
      await new InventoryCostMovement({ orgId, itemId: layer.itemId, sourceKey: 'return-disposition:' + id + ':' + input.requestId,
        sourceId: id, sourceType: 'ReturnWriteOff', date, actorId: actor.userId, quantity, valueMinor, currency: layer.currency,
        method: item.valuationMethod || 'FIFO', allocations: [{ layerId: layer._id, quantity, valueMinor }] }).save({ session });
      layer.remainingQty = 0; layer.remainingValueMinor = 0; layer.revision++;
    }
    await layer.save({ session });
    await new StockLedger({ orgId, companyId: orgId, itemId: item._id, itemName: item.name, itemSku: item.sku, warehouseId: layer.warehouseId,
      fromLocation: { type: 'QC_HOLD', code: record.rmaNumber }, toLocation: { type: input.action === 'Release' ? 'STORAGE_BIN' : 'SCRAP_BAY', code: bin || record.rmaNumber },
      bucketFrom: 'QUARANTINE_QC', bucketTo: input.action === 'Release' ? 'ACTIVE_STORAGE_BINS' : 'SCRAPPED', quantity, valuationRate: valueMinor / 100 / quantity,
      totalValuation: valueMinor / 100, referenceDocType: 'SALES_RETURN', referenceDocNumber: record.rmaNumber, actor, timestamp: date,
      serialNumbers: inspection.serial ? [inspection.serial] : undefined, batchNumber: layer.batchNumber }).save({ session });
    record.set('dispositions', [...history, { requestId: input.requestId, costLayerId: input.costLayerId, action: input.action, bin,
      reason: input.reason.trim(), actorId: actor.userId, date, quantity, valueMinor, currency: layer.currency, accountingStatus: 'Pending' }]);
    return record.save({ session });
  });
}
