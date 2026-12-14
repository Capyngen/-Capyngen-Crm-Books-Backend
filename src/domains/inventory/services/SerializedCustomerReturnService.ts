import mongoose from 'mongoose';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import SalesOrder from '../../billing/models/SalesOrder';
import Item, { type IItem } from '../models/Item';
import SalesReturn, { type ISalesReturnItem } from '../models/SalesReturn';
import StockLedger from '../models/StockLedger';
import { readSerialNumbers, selectReceiptSerials, serialKey } from './InboundSerialService';
import { receiptError } from './receiptError';
import type { WarehouseActor } from './RejectedReceiptCustody';
import { activeTransferWarehouse, addToBin, assertActiveStorageBin, currentItemStock, setItemStock } from './WarehouseTransferService';

export async function getCustomerReturnSerials(orgId: string, salesOrderId: string) {
  if (!mongoose.isValidObjectId(salesOrderId)) throw receiptError('Select a valid sales order', 400);
  const order = await SalesOrder.findOne(scopedIdFilter(salesOrderId, orgId));
  if (!order) throw receiptError('Sales order not found', 404);
  const items: IItem[] = await Item.find({
    ...buildTenantFilter(orgId), trackingType: 'Serial',
    _id: { $in: order.items.flatMap(line => line.item ? [line.item] : []) }
  });
  const pending = await SalesReturn.find({
    ...buildTenantFilter(orgId), salesOrderId: { $in: [salesOrderId, order._id] }, serialCustody: true, status: 'RMA Approved'
  }).select('items').lean();
  return items.map(item => {
    const reserved = new Set(pending.flatMap(record => (record.items as ISalesReturnItem[])
      .filter(line => String(line.itemId) === String(item._id)).flatMap(line => (line.serialNumbers || []).map(serialKey))));
    return {
      itemId: String(item._id),
      serialNumbers: (item.serialNumbers || []).filter(serial => serial.status === 'Sold' && serial.salesOrderId === salesOrderId &&
        serial.packageId && !reserved.has(serialKey(serial.serialNo))).map(serial => serial.serialNo)
    };
  });
}

export async function authorizeSerializedReturn(orgId: string, input: {
  salesOrderId: string; warehouseId: string; reason?: string; items: ISalesReturnItem[];
}) {
  if (!mongoose.isValidObjectId(input.salesOrderId) || !mongoose.isValidObjectId(input.warehouseId) ||
      !Array.isArray(input.items) || !input.items.length || input.items.length > 100) {
    throw receiptError('Select the original sales order, return warehouse and items', 400);
  }
  return mongoose.connection.transaction(async session => {
    const order = await SalesOrder.findOneAndUpdate(scopedIdFilter(input.salesOrderId, orgId),
      { $inc: { returnRevision: 1 } }, { session, returnDocument: 'after' });
    if (!order) throw receiptError('Sales order not found', 404);
    const orderId = String(order._id);
    const warehouse = await activeTransferWarehouse(orgId, input.warehouseId, session);
    const pending = await SalesReturn.find({
      ...buildTenantFilter(orgId), salesOrderId: { $in: [orderId, order._id] }, serialCustody: true, status: 'RMA Approved'
    }).select('items').session(session).lean();
    const seen = new Set<string>();
    const lines: ISalesReturnItem[] = [];
    for (const selection of input.items) {
      const id = String(selection?.itemId || '');
      if (!mongoose.isValidObjectId(id) || seen.has(id) || !order.items.some(line => String(line.item) === id)) {
        throw receiptError('Select each serialized item on the original order once', 400);
      }
      seen.add(id);
      const item: IItem | null = await Item.findOne(scopedIdFilter(id, orgId)).session(session);
      if (!item || item.trackingType !== 'Serial') throw receiptError('Select a serialized item');
      const reserved = new Set(pending.flatMap(record => (record.items as ISalesReturnItem[])
        .filter(line => String(line.itemId) === id).flatMap(line => (line.serialNumbers || []).map(serialKey))));
      const serials = (item.serialNumbers || []).filter(serial => serial.status === 'Sold' &&
        serial.salesOrderId === orderId && serial.packageId && !reserved.has(serialKey(serial.serialNo))).map(serial => serial.serialNo);
      if (!Number.isSafeInteger(selection.quantity) || selection.quantity <= 0) throw receiptError('Enter a positive serial quantity', 400);
      const serialNumbers = selectReceiptSerials(selection.serialNumbers, selection.quantity, serials,
        'Serial was not shipped on this order or is already on another RMA');
      lines.push({ itemId: item._id as mongoose.Types.ObjectId, name: item.name, sku: item.sku, quantity: selection.quantity, serialNumbers });
    }
    const id = new mongoose.Types.ObjectId();
    return new SalesReturn({
      _id: id, orgId, companyId: orgId, serialCustody: true, rmaNumber: 'RMA-' + String(id).slice(-12).toUpperCase(),
      salesOrderId: orderId, salesOrderNumber: order.salesOrderNumber, customerId: order.customer, warehouseId: input.warehouseId,
      warehouseName: warehouse.name, items: lines, reason: typeof input.reason === 'string' ? input.reason.trim().slice(0, 500) : undefined,
      status: 'RMA Approved'
    }).save({ session });
  });
}

type Disposition = 'Restockable (Good)' | 'Damaged / Scrap' | 'Warranty Repair';
type InspectedSerial = { itemId: string; serial: string; condition: Disposition; bin?: string };

export async function receiveSerializedCustomerReturn(orgId: string, id: string, input: { serials?: InspectedSerial[] }, actor: WarehouseActor) {
  return mongoose.connection.transaction(async session => {
    const rma = await SalesReturn.findOne({ ...scopedIdFilter(id, orgId), serialCustody: true }).session(session);
    if (!rma) throw receiptError('Serialized RMA not found', 404);
    if (['Received & Restocked', 'Received & Held'].includes(rma.status)) return rma;
    const rmaLines = rma.items as ISalesReturnItem[];
    if (rma.status !== 'RMA Approved' || !Array.isArray(input.serials) ||
        input.serials.length !== rmaLines.reduce((total, line) => total + line.quantity, 0)) {
      throw receiptError('Record a QC decision for every authorized serial', 400);
    }
    await SalesOrder.updateOne(scopedIdFilter(String(rma.salesOrderId), orgId), { $inc: { returnRevision: 1 } }, { session });
    const warehouseId = String(rma.warehouseId);
    const warehouse = await activeTransferWarehouse(orgId, warehouseId, session);
    const decisions = new Map<string, InspectedSerial>();
    for (const selection of input.serials) {
      if (!selection || !['Restockable (Good)', 'Damaged / Scrap', 'Warranty Repair'].includes(selection.condition)) {
        throw receiptError('Choose a disposition for each returned serial', 400);
      }
      const [serial] = readSerialNumbers([selection.serial]);
      const key = String(selection.itemId) + '/' + serialKey(serial);
      if (decisions.has(key)) throw receiptError('Inspect each serial once', 400);
      decisions.set(key, selection);
    }
    const date = new Date();
    let held = false;
    const inspections = [];
    for (const line of rmaLines) {
      const itemId = String(line.itemId);
      const item: IItem | null = await Item.findOne(scopedIdFilter(itemId, orgId)).session(session);
      if (!item || item.trackingType !== 'Serial') throw receiptError('The original serialized item is unavailable');
      for (const serialNo of line.serialNumbers || []) {
        const key = serialKey(serialNo);
        const selection = decisions.get(itemId + '/' + key);
        const serial = item.serialNumbers?.find(entry => serialKey(entry.serialNo) === key && entry.status === 'Sold' &&
          entry.salesOrderId === String(rma.salesOrderId) && entry.packageId);
        if (!selection || !serial) throw receiptError('Reconcile the shipped serial and recorded inspection for ' + serialNo);
        const restock = selection.condition === 'Restockable (Good)';
        let restoredValueMinor = 0;
        const bin = typeof selection.bin === 'string' ? selection.bin.trim() : '';
          const cost = await restoreInventoryCost(orgId, itemId, {
            key: 'return:' + String(rma._id) + ':' + itemId + ':' + key, type: 'CustomerReturn', id: String(rma._id), date,
            actorId: actor.userId || ''
          }, { quantity: 1, salesOrderId: String(rma.salesOrderId), warehouseId, serialNumbers: [serialNo], custody: restock ? 'Storage' : 'Quarantine' }, session);
          restoredValueMinor = cost.originalValueMinor;

        if (restock) {
          assertActiveStorageBin(warehouse, bin);
          addToBin(item, warehouseId, warehouse.name, bin, 1);
          setItemStock(item, currentItemStock(item) + 1);
        } else held = true;
        serial.status = restock ? 'Available' : 'Damaged';
        serial.warehouse = warehouseId;
        serial.bin = restock ? bin : undefined;
        serial.packageId = undefined;
        serial.salesOrderId = undefined;
        const rate = restoredValueMinor / 100;
        inspections.push({ itemId, costLayerId: String(cost._id), accountingStatus: 'Pending', serial: serialNo, condition: selection.condition, bin: restock ? bin : undefined });
        await new StockLedger({
          orgId, companyId: orgId, itemId: item._id, itemName: item.name, warehouseId,
          fromLocation: { type: 'CUSTOMER', code: String(rma.customerId) },
          toLocation: { type: restock ? 'STORAGE_BIN' : 'QC_HOLD', code: restock ? bin : rma.rmaNumber },
          bucketFrom: 'DISPATCHED_COGS', bucketTo: restock ? 'ACTIVE_STORAGE_BINS' : 'QUARANTINE_QC', quantity: 1,
          serialNumbers: [serialNo], referenceDocType: 'SALES_RETURN', referenceDocNumber: rma.rmaNumber,
          valuationRate: rate, totalValuation: rate, actor, timestamp: date
        }).save({ session });
      }
      await item.save({ session });
    }
    rma.set('serialInspection', inspections);
    rma.status = held ? 'Received & Held' : 'Received & Restocked';
    rma.receivedBy = actor.userId;
    rma.receivedAt = date;
    return rma.save({ session });
  });
}
import { restoreInventoryCost } from './InventoryCostService';
