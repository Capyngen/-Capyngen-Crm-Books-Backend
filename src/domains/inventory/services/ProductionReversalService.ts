import mongoose from 'mongoose';
import WorkOrder from '../models/WorkOrder';
import Item, { type IItem } from '../models/Item';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import StockLedger from '../models/StockLedger';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from '../../books/services/accountingState';
import { LedgerService } from '../../books/services/ledgerService';
import { recordInventoryCost } from './InventoryCostService';
import { activeTransferWarehouse, assertActiveStorageBin, binStock, addToBin, currentItemStock, setItemStock } from './WarehouseTransferService';
import { serialKey } from './InboundSerialService';
import type { WarehouseActor } from './RejectedReceiptCustody';
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });

export async function reverseProduction(orgId: string, id: string, actor: WarehouseActor, reason: string, booksActive: boolean) {
  if (!orgId || !actor.userId || typeof reason !== 'string' || !reason.trim() || reason.length > 500) throw fail('Verified actor and production reversal reason are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const order = await WorkOrder.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!order?.get('assemblyId')) throw fail('Completed production source not found', 404);
    const execution = await mongoose.connection.collection('inventoryassemblies').findOne({ _id: new mongoose.Types.ObjectId(order.get('assemblyId')), orgId }, { session });
    if (!execution) throw fail('Original production carrying-cost execution is unavailable');
    if (execution.reversal) return order;
    if (order.status !== 'Completed') throw fail('Only completed production can be reversed');
    if (await mongoose.connection.collection('stocksourceaccounting').findOne({ orgId, sourceId: String(execution._id), status: 'Posted' }, { session })) throw fail('Reverse the later source-accounting adoption before reversing production');
    if (order.get('accountingStatus') === 'Posted' && !booksActive) throw fail('Restore Books access before reversing posted production accounting');
    const output = await InventoryCostLayer.findOne({ _id: execution.layerId, orgId }).session(session);
    if (!output || output.remainingQty !== output.quantity || output.remainingValueMinor !== execution.finishedValueMinor || output.custody !== 'Storage') throw fail('Reconcile subsequent output issues, transfers or cost adjustments before reversing production');
    const kit: IItem | null = await Item.findOne(scopedIdFilter(execution.itemId, orgId)).session(session);
    const source = await activeTransferWarehouse(orgId, execution.sourceWarehouseId, session);
    const target = await activeTransferWarehouse(orgId, execution.targetWarehouseId, session);
    assertActiveStorageBin(source, execution.sourceBin); assertActiveStorageBin(target, execution.targetBin);
    const outputBin = kit && binStock(kit, execution.targetWarehouseId, execution.targetBin);
    if (!kit || !outputBin || outputBin.stockOnHand - outputBin.committedStock < execution.goodQuantity || currentItemStock(kit) < execution.goodQuantity) throw fail('Original finished stock is no longer available in its production bin');
    const date = new Date();
    for (const serialNo of execution.outputSerialNumbers || []) {
      const serial = kit.serialNumbers?.find(row => serialKey(row.serialNo) === serialKey(serialNo) && row.status === 'Available' && row.warehouse === execution.targetWarehouseId && row.bin === execution.targetBin);
      if (!serial) throw fail('Original output serial custody changed');
      serial.status = 'Voided'; serial.productionId = String(execution._id);
    }
    if (execution.outputBatch) {
      const batch = kit.batches?.find(row => row.batchNo === execution.outputBatch.batchNumber && row.warehouse === execution.targetWarehouseId && row.bin === execution.targetBin);
      if (!batch || batch.quantity - (batch.committedQuantity || 0) < execution.goodQuantity) throw fail('Original output batch custody changed');
      batch.quantity = Number((batch.quantity - execution.goodQuantity).toFixed(9));
    }
    outputBin.stockOnHand = Number((outputBin.stockOnHand - execution.goodQuantity).toFixed(9)); outputBin.availableStock = outputBin.stockOnHand - outputBin.committedStock;
    setItemStock(kit, currentItemStock(kit) - execution.goodQuantity); await kit.save({ session });
    const reversalMovement = await new InventoryCostMovement({ orgId, itemId: kit._id, sourceKey: 'production-reversal:' + id,
      sourceType: 'ProductionReversal', sourceId: id, date, actorId: actor.userId, quantity: execution.goodQuantity, valueMinor: execution.finishedValueMinor,
      currency: output.currency, method: kit.valuationMethod || 'FIFO', allocations: [{ layerId: output._id, quantity: execution.goodQuantity, valueMinor: execution.finishedValueMinor }] }).save({ session });
    output.remainingQty = 0; output.remainingValueMinor = 0; output.revision++; await output.save({ session });
    await new StockLedger({ orgId, companyId: orgId, itemId: kit._id, itemName: kit.name, itemSku: kit.sku, warehouseId: execution.targetWarehouseId,
      fromLocation: { type: 'STORAGE_BIN', code: execution.targetBin }, toLocation: { type: 'PRODUCTION_REVERSAL', code: order.workOrderNumber }, bucketFrom: 'ACTIVE_STORAGE_BINS', bucketTo: 'PRODUCTION_REVERSED',
      quantity: execution.goodQuantity, totalValuation: execution.finishedValueMinor / 100, valuationRate: execution.finishedValueMinor / 100 / execution.goodQuantity,
      costMovementId: reversalMovement._id, referenceDocType: 'WORK_ORDER', referenceDocNumber: order.workOrderNumber, actor, timestamp: date }).save({ session });
    for (const [index, consumed] of execution.consumptions.entries()) {
      const item: IItem | null = await Item.findOne(scopedIdFilter(consumed.itemId, orgId)).session(session);
      const movement = await InventoryCostMovement.findOne({ _id: consumed.movementId, orgId }).session(session);
      if (!item || !movement || movement.costAdjustments.some(row => row.active)) throw fail('Reconcile later component cost adjustments before reversing production');
      for (const serialNo of consumed.serialNumbers || []) {
        const serial = item.serialNumbers?.find(row => serialKey(row.serialNo) === serialKey(serialNo) && row.status === 'Consumed' && row.productionId === String(execution._id));
        if (!serial) throw fail('Consumed component serial custody changed');
        serial.status = 'Available'; serial.productionId = undefined;
      }
      if (consumed.batchNumber) {
        const batch = item.batches?.find(row => row.batchNo === consumed.batchNumber && row.warehouse === execution.sourceWarehouseId && row.bin === execution.sourceBin);
        if (!batch) throw fail('Original consumed component batch is unavailable'); batch.quantity += consumed.quantity;
      }
      await recordInventoryCost(orgId, consumed.itemId, { key: 'production-reversal:' + id + ':' + index, type: 'ProductionReversal', id, date, actorId: actor.userId },
        { quantity: consumed.quantity, valueMinor: consumed.valueMinor, warehouseId: execution.sourceWarehouseId, batchNumber: consumed.batchNumber, expiryDate: item.batches?.find(row => row.batchNo === consumed.batchNumber && row.warehouse === execution.sourceWarehouseId && row.bin === execution.sourceBin)?.expiryDate ? new Date(item.batches.find(row => row.batchNo === consumed.batchNumber && row.warehouse === execution.sourceWarehouseId && row.bin === execution.sourceBin)!.expiryDate!) : undefined, parentMovementId: consumed.movementId }, session);
      addToBin(item, execution.sourceWarehouseId, source.name, execution.sourceBin, consumed.quantity); setItemStock(item, currentItemStock(item) + consumed.quantity); await item.save({ session });
      await new StockLedger({ orgId, companyId: orgId, itemId: item._id, itemName: item.name, itemSku: item.sku, warehouseId: execution.sourceWarehouseId,
        fromLocation: { type: 'PRODUCTION_REVERSAL', code: order.workOrderNumber }, toLocation: { type: 'STORAGE_BIN', code: execution.sourceBin }, bucketFrom: 'PRODUCTION_REVERSED', bucketTo: 'ACTIVE_STORAGE_BINS',
        quantity: consumed.quantity, totalValuation: consumed.valueMinor / 100, valuationRate: consumed.valueMinor / 100 / consumed.quantity, serialNumbers: consumed.serialNumbers, batchNumber: consumed.batchNumber,
        referenceDocType: 'WORK_ORDER', referenceDocNumber: order.workOrderNumber, actor, timestamp: date }).save({ session });
    }
    if (order.get('accountingStatus') === 'Posted') await LedgerService.voidTransaction(orgId, id, date, session);
    await mongoose.connection.collection('inventoryassemblies').updateOne({ _id: execution._id, orgId }, { $set: { reversal: { date, actorId: actor.userId, reason: reason.trim() }, accountingStatus: 'Reversed' } }, { session });
    order.set('reversal', { date, actorId: actor.userId, reason: reason.trim() }); order.set('accountingStatus', 'Reversed'); order.status = 'Cancelled'; return order.save({ session });
  });
}
