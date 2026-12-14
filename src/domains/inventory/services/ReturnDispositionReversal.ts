import mongoose from 'mongoose';
import SalesReturn from '../models/SalesReturn';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import Item, { type IItem } from '../models/Item';
import StockLedger from '../models/StockLedger';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from '../../books/services/accountingState';
import { binStock, currentItemStock, setItemStock } from './WarehouseTransferService';
import { serialKey } from './InboundSerialService';
import type { WarehouseActor } from './RejectedReceiptCustody';
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export async function reverseReturnDisposition(orgId: string, returnId: string, requestId: string, actor: WarehouseActor, reason: string) {
  if (!orgId || !actor.userId || !requestId || typeof reason !== 'string' || !reason.trim() || reason.length > 500) throw fail('Verified actor, original disposition and reversal reason are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const record = await SalesReturn.findOne(scopedIdFilter(returnId, orgId)).session(session);
    if (!record) throw fail('Return not found', 404);
    const history = (record.get('dispositions') || []) as any[], original = history.find(row => row.requestId === requestId);
    if (!original) throw fail('Original disposition not found', 404);
    if (original.reversal) return record;
    const layer = await InventoryCostLayer.findOne({ _id: original.costLayerId, orgId, sourceId: returnId }).session(session);
    const item: IItem | null = layer ? await Item.findOne(scopedIdFilter(String(layer.itemId), orgId)).session(session) : null;
    if (!layer || !item) throw fail('Original return carrying source is unavailable');
    const date = new Date(); let valueMinor = layer.remainingValueMinor;
    if (original.action === 'WriteOff') {
      if (await mongoose.connection.collection('stocksourceaccounting').findOne({ orgId, sourceKey: 'WriteOff:' + returnId + '/' + requestId, status: 'Posted' }, { session })) throw fail('Reverse actual write-off accounting adoption before reversing physical disposition');
      const movement = await InventoryCostMovement.findOne({ orgId, sourceId: returnId, sourceKey: 'return-disposition:' + returnId + ':' + requestId, sourceType: 'ReturnWriteOff' }).session(session);
      if (!movement || layer.remainingQty !== 0 || movement.costAdjustments.filter(row => row.active).reduce((sum, row) => sum + (row.valueMinor || 0), 0) !== 0) throw fail('Reconcile subsequent write-off cost corrections before reversing disposition');
      valueMinor = original.valueMinor; layer.remainingQty = original.quantity; layer.remainingValueMinor = valueMinor; layer.custody = 'Quarantine';
      movement.set('reversedAt', date); await movement.save({ session });
    } else {
      if (layer.custody !== 'Storage' || layer.remainingQty !== original.quantity) throw fail('Reverse subsequent released-stock consumption before returning it to hold');
      const balance = binStock(item, String(layer.warehouseId), original.bin);
      if (!balance || balance.stockOnHand - balance.committedStock < original.quantity || currentItemStock(item) < original.quantity) throw fail('Released stock is not available in the original bin');
      const inspection = [...(record.get('serialInspection') || []), ...(record.get('lineInspection') || [])].find((row: any) => row.costLayerId === original.costLayerId);
      if (item.trackingType === 'Serial') {
        const serial = item.serialNumbers?.find(row => inspection?.serial && serialKey(row.serialNo) === serialKey(inspection.serial) && row.status === 'Available' && row.warehouse === layer.warehouseId && row.bin === original.bin);
        if (!serial) throw fail('Released serial custody changed'); serial.status = 'Damaged'; serial.bin = undefined;
      }
      if (item.trackingType === 'Batch') {
        const batch = item.batches?.find(row => row.batchNo === layer.batchNumber && row.warehouse === layer.warehouseId && row.bin === original.bin);
        if (!batch || batch.quantity - (batch.committedQuantity || 0) < original.quantity) throw fail('Released batch custody changed'); batch.quantity -= original.quantity;
      }
      balance.stockOnHand -= original.quantity; balance.availableStock = balance.stockOnHand - balance.committedStock;
      setItemStock(item, currentItemStock(item) - original.quantity); await item.save({ session }); layer.custody = 'Quarantine';
    }
    layer.revision++; await layer.save({ session });
    await new StockLedger({ orgId, companyId: orgId, itemId: item._id, itemName: item.name, itemSku: item.sku, warehouseId: layer.warehouseId,
      fromLocation: { type: original.action === 'WriteOff' ? 'SCRAP_BAY' : 'STORAGE_BIN', code: original.bin || record.rmaNumber }, toLocation: { type: 'QC_HOLD', code: record.rmaNumber },
      bucketFrom: original.action === 'WriteOff' ? 'SCRAPPED' : 'ACTIVE_STORAGE_BINS', bucketTo: 'QUARANTINE_QC', quantity: original.quantity,
      valuationRate: valueMinor / 100 / original.quantity, totalValuation: valueMinor / 100, referenceDocType: 'SALES_RETURN', referenceDocNumber: record.rmaNumber, actor, timestamp: date }).save({ session });
    original.reversal = { date, actorId: actor.userId, reason: reason.trim() }; record.set('dispositions', history); return record.save({ session });
  });
}
