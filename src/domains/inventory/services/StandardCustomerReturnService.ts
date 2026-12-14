import mongoose from 'mongoose';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockSalesOrderBilling } from '../../billing/services/ShipmentInvoiceService';
import SalesOrder from '../../billing/models/SalesOrder';
import SalesReturn, { type ISalesReturnItem } from '../models/SalesReturn';
import Shipment from '../models/Shipment';
import Item, { type IItem } from '../models/Item';
import StockLedger from '../models/StockLedger';
import { activeTransferWarehouse, addToBin, assertActiveStorageBin, currentItemStock, setItemStock } from './WarehouseTransferService';
import { receiptError } from './receiptError';
import type { WarehouseActor } from './RejectedReceiptCustody';
import { isBatchAvailable } from './batchAvailability';

export async function getBatchReturnOptions(orgId: string, orderId: string) {
  const shipments = await Shipment.find({ ...buildTenantFilter(orgId), salesOrderId: orderId,
    status: { $in: ['Shipped', 'Delivered'] } }).select('items').lean();
  const entries = new Map<string, { itemId: string; batchNo: string }>();
  for (const shipment of shipments) for (const line of shipment.items) {
    if (line.batchNo) entries.set(String(line.item) + '/' + line.batchNo, { itemId: String(line.item), batchNo: line.batchNo });
  }
  return [...entries.values()];
}

export async function authorizeStandardReturn(orgId: string, input: Record<string, any>) {
  return mongoose.connection.transaction(async session => {
    const order = mongoose.isValidObjectId(input.salesOrderId)
      ? await lockSalesOrderBilling(orgId, input.salesOrderId, session) : null;
    if (!order) throw receiptError('Select the original sales order in this workspace', 400);
    const warehouse = await activeTransferWarehouse(orgId, String(input.warehouseId || ''), session);
    if (!Array.isArray(input.items) || !input.items.length || input.items.length > 100) throw receiptError('Select the returned items', 400);
    const scope = buildTenantFilter(orgId);
    const shipments = await Shipment.find({ ...scope, salesOrderId: order._id, status: { $in: ['Shipped', 'Delivered'] } }).session(session);
    const returns = await SalesReturn.find({ ...scope, salesOrderId: { $in: [order._id, String(order._id)] }, status: { $ne: 'Rejected' } }).session(session);
    const lines: ISalesReturnItem[] = [];
    const seen = new Set<string>();
    for (const selection of input.items) {
      const itemId = String(selection?.itemId || '');
      const quantity = Number(selection?.quantity);
      if (!mongoose.isValidObjectId(itemId) || seen.has(itemId) || !Number.isFinite(quantity) || quantity <= 0 ||
          !order.items.some(line => String(line.item) === itemId)) throw receiptError('Select each original order item once with a positive quantity', 400);
      seen.add(itemId);
      const item: IItem | null = await Item.findOne(scopedIdFilter(itemId, orgId)).session(session);
      if (!item || item.trackingType === 'Serial') throw receiptError('Use the serialized return workflow for this item');
      const batchNo = item.trackingType === 'Batch' ? String(selection.batchNo || '').trim() : undefined;
      if (item.trackingType === 'Batch' && !batchNo) throw receiptError('Select the original shipped batch', 400);
      if (batchNo && returns.some(record => (record.items as ISalesReturnItem[]).some(line => String(line.itemId) === itemId && !line.batchNo))) {
        throw receiptError('Reconcile earlier returns with their original batches before authorizing another return');
      }
      const shipped = shipments.flatMap(shipment => shipment.items).filter(line => String(line.item) === itemId && (!batchNo || line.batchNo === batchNo))
        .reduce((sum, line) => sum + line.quantity, 0);
      const reserved = returns.flatMap(record => record.items as ISalesReturnItem[]).filter(line => String(line.itemId) === itemId && (!batchNo || line.batchNo === batchNo))
        .reduce((sum, line) => sum + line.quantity, 0);
      if (quantity + reserved > shipped + 1e-9) throw receiptError('Return quantity exceeds dispatched quantity remaining on the order');
      lines.push({ itemId, name: item.name, sku: item.sku, quantity, batchNo, condition: selection.condition || input.condition || 'Restockable (Good)' });
    }
    const id = new mongoose.Types.ObjectId();
    return new SalesReturn({ _id: id, orgId, companyId: orgId, rmaNumber: 'RMA-' + String(id).slice(-12).toUpperCase(),
      salesOrderId: String(order._id), salesOrderNumber: order.salesOrderNumber, customerId: order.customer,
      warehouseId: warehouse._id, warehouseName: warehouse.name, items: lines, reason: input.reason,
      condition: input.condition, status: 'RMA Approved', serialCustody: false }).save({ session });
  });
}

export async function receiveStandardReturn(orgId: string, id: string, decisions: {
  itemId: string; condition: string; bin?: string;
}[], actor: WarehouseActor) {
  return mongoose.connection.transaction(async session => {
    const record = await SalesReturn.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!record || record.serialCustody) throw receiptError('Standard return not found', 404);
    if (record.receivedAt) return record;
    if (record.status !== 'RMA Approved' || !Array.isArray(decisions) || decisions.length !== record.items.length) {
      throw receiptError('Record a QC disposition for every return line', 400);
    }
    const order = await lockSalesOrderBilling(orgId, String(record.salesOrderId), session);
    if (!order) throw receiptError('Reconcile the return with its original sales order');
    const warehouse = await activeTransferWarehouse(orgId, String(record.warehouseId), session);
    const seen = new Set<string>();
    let held = false;
    const inspections = [];
    for (const selection of decisions) {
      const itemId = String(selection.itemId);
      const line = (record.items as ISalesReturnItem[]).find(entry => String(entry.itemId) === itemId);
      if (!line || seen.has(itemId) || !['Restockable (Good)', 'Damaged / Scrap', 'Warranty Repair'].includes(selection.condition)) {
        throw receiptError('Inspect each authorized return line once', 400);
      }
      seen.add(itemId);
      const item: IItem | null = await Item.findOne(scopedIdFilter(itemId, orgId)).session(session);
      if (!item || item.trackingType === 'Serial') throw receiptError('Reconcile the returned stock item before receipt');
      const restock = selection.condition === 'Restockable (Good)';
      let restoredValueMinor = 0;
      const bin = String(selection.bin || '').trim();
      const restoredCost = await restoreInventoryCost(orgId, itemId, {
          key: 'return:' + String(record._id) + ':' + itemId, type: 'CustomerReturn', id: String(record._id), date: new Date(), actorId: actor.userId || ''
        }, { quantity: line.quantity, salesOrderId: String(order._id), warehouseId: String(warehouse._id), batchNumber: line.batchNo, custody: restock ? 'Storage' : 'Quarantine' }, session);
        restoredValueMinor = restoredCost.originalValueMinor;

      if (restock) {
        assertActiveStorageBin(warehouse, bin);
        if (item.trackingType === 'Batch') {
          const sources = (item.batches || []).filter(batch => batch.batchNo === line.batchNo);
          if (!sources.length || new Set(sources.map(batch => batch.expiryDate || '')).size !== 1 ||
              !isBatchAvailable({ status: 'Active', expiryDate: sources[0].expiryDate })) {
            throw receiptError('Reconcile the original batch expiry before returning it to available stock');
          }
          const target = sources.find(batch => batch.warehouse === String(warehouse._id) && batch.bin === bin);
          if (target) {
            if (target.status !== 'Active') throw receiptError('Choose an active destination batch location');
            target.quantity += line.quantity;
          } else {
            item.batches ??= [];
            item.batches.push({ batchNo: line.batchNo!, warehouse: String(warehouse._id), bin, quantity: line.quantity,
              expiryDate: sources[0].expiryDate, mfgDate: sources[0].mfgDate, committedQuantity: 0, status: 'Active' });
          }
        }
        addToBin(item, String(warehouse._id), warehouse.name, bin, line.quantity);
        setItemStock(item, currentItemStock(item) + line.quantity);
        await item.save({ session });
      } else held = true;
      const rate = restoredValueMinor / 100 / line.quantity;
      await new StockLedger({ orgId, companyId: orgId, itemId, itemName: item.name, itemSku: item.sku,
        warehouseId: String(warehouse._id), fromLocation: { type: 'CUSTOMER', code: String(record.customerId) },
        toLocation: { type: restock ? 'STORAGE_BIN' : 'QC_HOLD', code: restock ? bin : record.rmaNumber },
        bucketFrom: 'DISPATCHED_COGS', bucketTo: restock ? 'ACTIVE_STORAGE_BINS' : 'QUARANTINE_QC',
        quantity: line.quantity, batchNumber: line.batchNo, valuationRate: rate, totalValuation: line.quantity * rate,
        referenceDocType: 'SALES_RETURN', referenceDocNumber: record.rmaNumber, actor, timestamp: new Date() }).save({ session });
      inspections.push({ itemId, costLayerId: String(restoredCost._id), accountingStatus: 'Pending', quantity: line.quantity, condition: selection.condition, bin: restock ? bin : undefined });
    }
    record.set('lineInspection', inspections);
    record.receivedAt = new Date(); record.receivedBy = actor.userId;
    record.status = held ? 'Received & Held' : 'Received & Restocked';
    return record.save({ session });
  });
}
import { restoreInventoryCost } from './InventoryCostService';
