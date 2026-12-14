import mongoose from 'mongoose';
import InventoryAdjustment from '../models/InventoryAdjustment';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import Item, { type IItem } from '../models/Item';
import StockLedger from '../models/StockLedger';
import CycleCount from '../models/CycleCount';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from '../../books/services/accountingState';
import { LedgerService } from '../../books/services/ledgerService';
import { recordInventoryCost } from './InventoryCostService';
import { activeTransferWarehouse, assertActiveStorageBin, binStock, addToBin, currentItemStock, setItemStock } from './WarehouseTransferService';
import { serialKey } from './InboundSerialService';
interface Actor { userId: string; name: string; role: string }
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export async function reverseInventoryAdjustment(orgId: string, id: string, actor: Actor, reason: string, booksActive: boolean) {
  if (!orgId || !actor.userId || typeof reason !== 'string' || !reason.trim() || reason.length > 500) throw fail('Verified actor and adjustment reversal reason are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const doc = await InventoryAdjustment.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!doc) throw fail('Adjustment not found', 404);
    if (doc.get('reversal')?.date) return doc;
    if (doc.status !== 'Adjusted') throw fail('Only a posted stock adjustment can be reversed');
    if (await mongoose.connection.collection('stocksourceaccounting').findOne({ orgId, sourceKey: 'Adjustment:' + id, status: 'Posted' }, { session })) throw fail('Reverse later financial source adoption first');
    if (doc.get('postingId') && !booksActive) throw fail('Restore Books access before reversing a posted financial adjustment');
    const date = new Date();
    for (const [index, line] of (doc.items as any[]).entries()) {
      const item: IItem | null = await Item.findOne(scopedIdFilter(String(line.item), orgId)).session(session);
      if (!item) throw fail('Original stock item is unavailable');
      const warehouseId = String(line.warehouse || doc.warehouseId || ''), warehouse = await activeTransferWarehouse(orgId, warehouseId, session), bin = line.bin || '';
      assertActiveStorageBin(warehouse, bin);
      const valueMinor = Math.round(line.valueAdjusted * 100), quantity = line.quantityAdjusted;
      if (doc.mode === 'value') {
        const layer = await InventoryCostLayer.findOne({ _id: line.costLayerId, orgId, itemId: item._id }).session(session);
        if (!layer || line.valueBefore === undefined || layer.remainingValueMinor !== line.valueBefore + valueMinor || layer.remainingQty !== line.quantityBefore) throw fail('Reconcile subsequent valuation/quantity changes before reversing this write-down/recovery');
        layer.remainingValueMinor = line.valueBefore; layer.revision++; layer.costAdjustments.push({ correctionId: id + '_REVERSAL', valueMinor: -valueMinor, kind: 'Valuation' }); await layer.save({ session });
      } else if (quantity > 0) {
        const layer = await InventoryCostLayer.findOne({ _id: line.costLayerId, orgId, itemId: item._id }).session(session), balance = binStock(item, warehouseId, bin);
        if (!layer || layer.remainingQty !== quantity || layer.remainingValueMinor !== valueMinor || !balance || balance.stockOnHand - balance.committedStock < quantity || currentItemStock(item) < quantity) throw fail('Reverse subsequent surplus-stock consumption or cost changes first');
        for (const serialNo of line.serialNumbers || []) {
          const serial = item.serialNumbers?.find(row => serialKey(row.serialNo) === serialKey(serialNo) && row.status === 'Available' && row.warehouse === warehouseId && row.bin === bin);
          if (!serial) throw fail('Incoming adjustment serial custody changed'); serial.status = 'Voided';
        }
        if (line.batchNumber) {
          const batch = item.batches?.find(row => row.batchNo === line.batchNumber && row.warehouse === warehouseId && row.bin === bin);
          if (!batch || batch.quantity - (batch.committedQuantity || 0) < quantity) throw fail('Incoming adjustment batch custody changed'); batch.quantity -= quantity;
        }
        balance.stockOnHand -= quantity; balance.availableStock = balance.stockOnHand - balance.committedStock;
        setItemStock(item, currentItemStock(item) - quantity); await item.save({ session });
        await new InventoryCostMovement({ orgId, itemId: item._id, sourceKey: 'adjustment-reversal:' + id + ':' + index, sourceType: 'StockAdjustmentReversal', sourceId: id,
          date, actorId: actor.userId, currency: layer.currency, method: item.valuationMethod || 'FIFO', quantity, valueMinor,
          allocations: [{ layerId: layer._id, quantity, valueMinor }] }).save({ session });
        layer.remainingQty = 0; layer.remainingValueMinor = 0; layer.revision++; await layer.save({ session });
      } else {
        const movement = await InventoryCostMovement.findOne({ _id: line.costMovementId, orgId, itemId: item._id }).session(session);
        if (!movement || movement.costAdjustments.filter(row => row.active).reduce((sum, row) => sum + (row.valueMinor || 0), 0) !== 0) throw fail('Reconcile original deficit cost provenance and later amendments first');
        for (const serialNo of line.serialNumbers || []) {
          const serial = item.serialNumbers?.find(row => serialKey(row.serialNo) === serialKey(serialNo) && row.status === 'Damaged' && row.warehouse === warehouseId && row.bin === bin);
          if (!serial) throw fail('Deficit serial custody changed'); serial.status = 'Available';
        }
        if (line.batchNumber) {
          const batch = item.batches?.find(row => row.batchNo === line.batchNumber && row.warehouse === warehouseId && row.bin === bin);
          if (!batch) throw fail('Original deficit batch is unavailable'); batch.quantity -= quantity;
        }
        await recordInventoryCost(orgId, String(item._id), { key: 'adjustment-reversal:' + id + ':' + index, type: 'StockAdjustmentReversal', id, date, actorId: actor.userId },
          { quantity: -quantity, valueMinor: -valueMinor, warehouseId, batchNumber: line.batchNumber, parentMovementId: String(movement._id), expiryDate: line.expiryDate ? new Date(line.expiryDate) : undefined }, session);
        movement.reversedAt = date; await movement.save({ session });
        addToBin(item, warehouseId, warehouse.name, bin, -quantity); setItemStock(item, currentItemStock(item) - quantity); await item.save({ session });
      }
      if (quantity) await new StockLedger({ orgId, companyId: orgId, itemId: item._id, itemName: item.name, itemSku: item.sku, warehouseId,
        fromLocation: { type: quantity > 0 ? 'STORAGE_BIN' : 'COUNT_REVERSAL', code: quantity > 0 ? bin : doc.referenceNumber },
        toLocation: { type: quantity > 0 ? 'COUNT_REVERSAL' : 'STORAGE_BIN', code: quantity > 0 ? doc.referenceNumber : bin },
        bucketFrom: quantity > 0 ? 'ACTIVE_STORAGE_BINS' : 'COUNT_DEFICIT', bucketTo: quantity > 0 ? 'COUNT_SURPLUS' : 'ACTIVE_STORAGE_BINS',
        quantity: Math.abs(quantity), totalValuation: Math.abs(valueMinor) / 100, valuationRate: Math.abs(valueMinor) / 100 / Math.abs(quantity),
        referenceDocType: 'ADJUSTMENT', referenceDocNumber: doc.referenceNumber, actor, timestamp: date }).save({ session });
    }
    if (doc.get('postingId')) await LedgerService.voidTransaction(orgId, id, date, session);
    doc.status = 'Cancelled'; doc.set('accountingStatus', 'Reversed'); doc.set('reversal', { date, actorId: actor.userId, reason: reason.trim() }); await doc.save({ session });
    await CycleCount.updateMany({ orgId, adjustmentId: doc._id, status: 'Reconciled' }, { $set: { status: 'Under Review' }, $unset: { reconciledAt: 1, reconciledBy: 1 } }, { session }); return doc;
  });
}
