import { createHash } from 'node:crypto';
import { consumeInventoryCost } from './InventoryCostService';
import { isBatchAvailable, compareBatchesFEFO, planBatchesFEFO } from './batchAvailability';
import mongoose, { type ClientSession } from 'mongoose';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockSalesOrderBilling } from '../../billing/services/ShipmentInvoiceService';
import SalesOrder, { type ISalesOrderItem } from '../../billing/models/SalesOrder';
import FulfillmentOrder from '../models/FulfillmentOrder';
import DeliveryChallan from '../models/DeliveryChallan';
import Item, { type IItem } from '../models/Item';
import Package, { type IPackageItem } from '../models/Package';
import Shipment from '../models/Shipment';
import StockLedger from '../models/StockLedger';
import { readSerialNumbers, selectReceiptSerials, serialKey } from './InboundSerialService';
import { receiptError } from './receiptError';
import { activeTransferWarehouse, assertActiveStorageBin, binStock, currentItemStock, setItemStock } from './WarehouseTransferService';
import type { WarehouseActor } from './RejectedReceiptCustody';

type StockLine = { item?: unknown; itemId?: unknown; sku?: string; name?: string; serialNumbers?: string[] };
type PackageLine = IPackageItem & { salesOrderLineId: string; bin: string };
type SalesLine = ISalesOrderItem & { _id: mongoose.Types.ObjectId };

export async function hasSerializedStock(orgId: string, lines: StockLine[], session?: ClientSession, includeBatches = false) {
  const ids = lines.map(line => line?.itemId || line?.item).filter(id => mongoose.isValidObjectId(id));
  const codes = [...new Set(lines.flatMap(line => line?.sku ? [line.sku] : []))];
  const names = [...new Set(lines.flatMap(line => line?.name ? [line.name] : []))];
  if (lines.some(line => line?.serialNumbers?.length)) return true;
  if (!ids.length && !codes.length && !names.length) return false;
  return Boolean(await Item.exists({
    $and: [buildTenantFilter(orgId), { $or: [{ _id: { $in: ids } }, { sku: { $in: codes } }, { name: { $in: names } }] }],
    trackingType: includeBatches ? { $in: ['Serial', 'Batch'] } : 'Serial'
  }).session(session ?? null));
}

export async function hasTrackedStock(orgId: string, lines: StockLine[], session?: ClientSession) {
  return hasSerializedStock(orgId, lines, session, true);
}

async function syncSerialFulfillment(orgId: string, orderId: string, orderNumber: string, session: ClientSession, fulfilled = false) {
  const scope = buildTenantFilter(orgId);
  const active = fulfilled ? [] : await Package.find({
    ...scope, salesOrderId: orderId, serialCustody: true, status: { $in: ['Allocated', 'Picked', 'Packed'] }
  }).select('status').session(session).lean();
  const stages = new Set(active.map(record => record.status));
  let stage = 'To Pick';
  if (fulfilled) stage = 'Shipped';
  else if (!stages.has('Allocated')) {
    if (stages.has('Picked')) stage = 'Picked';
    else if (stages.has('Packed')) stage = 'Packed';
  }
  await FulfillmentOrder.updateMany({
    $and: [scope, { $or: [{ salesOrderId: { $in: [orderId, new mongoose.Types.ObjectId(orderId)] } }, { salesOrderNumber: orderNumber }] }]
  }, { $set: { stage, serialWorkflow: true } }, { session });
}

async function getItem(orgId: string, id: string, session: ClientSession): Promise<IItem> {
  const item = await Item.findOne(scopedIdFilter(id, orgId)).session(session);
  if (!item || item.type === 'service') throw receiptError('Select an available stock item');
  return item;
}

export async function serializedPickOptions(orgId: string, salesOrderId: string, warehouseId: string) {
  if (![salesOrderId, warehouseId].every(id => mongoose.isValidObjectId(id))) throw receiptError('Select a valid sales order and warehouse', 400);
  const order = await SalesOrder.findOne(scopedIdFilter(salesOrderId, orgId));
  if (!order) throw receiptError('Sales order not found', 404);
  const warehouse = await activeTransferWarehouse(orgId, warehouseId);
  const locations = warehouse.bins?.filter((bin: { status: string; isDamaged?: boolean; isQuarantine?: boolean }) =>
    bin.status === 'Active' && !bin.isDamaged && !bin.isQuarantine
  ) || [];
  const bins = new Set(locations.map((bin: { binCode: string }) => bin.binCode));
  const stock: IItem[] = await Item.find({
    ...buildTenantFilter(orgId), _id: { $in: order.items.flatMap(line => line.item ? [line.item] : []) }
  });
  return stock.filter(item => item.type !== 'service').map(item => ({
    itemId: String(item._id), trackingType: item.trackingType,
    bins: (item.warehouseStock || []).filter(balance => String(balance.warehouse) === warehouseId &&
      bins.has(balance.bin) && balance.stockOnHand > (balance.committedStock || 0)).map(balance => ({
      bin: balance.bin,
      available: balance.stockOnHand - (balance.committedStock || 0),
      batches: (item.batches || []).filter(batch => isBatchAvailable(batch) && batch.warehouse === warehouseId &&
        batch.bin === balance.bin && batch.quantity > (batch.committedQuantity || 0)).sort(compareBatchesFEFO).map(batch => ({
        batchNo: batch.batchNo, expiryDate: batch.expiryDate, available: batch.quantity - (batch.committedQuantity || 0)
      })),
      serialNumbers: (item.serialNumbers || []).filter(serial =>
        serial.status === 'Available' && serial.warehouse === warehouseId && serial.bin === balance.bin
      ).map(serial => serial.serialNo)
    }))
  }));
}

export async function allocateSerializedPackage(orgId: string, input: {
  salesOrderId: string; warehouseId: string; items: PackageLine[]; notes?: string; carrier?: string; requestId?: string;
  dimensions?: string; weightKg?: number;
}) {
  if (!mongoose.isValidObjectId(input.salesOrderId) || !mongoose.isValidObjectId(input.warehouseId) ||
      !Array.isArray(input.items) || !input.items.length || input.items.length > 200) {
    throw receiptError('Select a sales order, warehouse, and stock lines', 400);
  }
  if (input.requestId !== undefined && !/^[\w-]{1,100}$/.test(input.requestId)) throw receiptError('Enter a valid allocation request ID', 400);
  const requestHash = input.requestId ? createHash('sha256').update(JSON.stringify({ salesOrderId: input.salesOrderId, warehouseId: input.warehouseId, notes: input.notes, carrier: input.carrier, dimensions: input.dimensions, weightKg: input.weightKg, items: input.items.map(line => ({ salesOrderLineId: line.salesOrderLineId, itemId: String(line.itemId), bin: line.bin, quantity: line.quantity, batchNo: line.batchNo || '', serialNumbers: (line.serialNumbers || []).map(serialKey).sort() })) })).digest('hex') : undefined;
  return mongoose.connection.transaction(async session => {
    const salesOrder = await lockSalesOrderBilling(orgId, input.salesOrderId, session);
    if (input.requestId) {
      const replay = await Package.findOne({ orgId, allocationRequestId: input.requestId }).session(session);
      if (replay) { if (replay.allocationRequestHash !== requestHash) throw receiptError('This request ID already allocated a different package'); return replay; }
    }
    if (!salesOrder || !['Open', 'Confirmed', 'Invoiced'].includes(salesOrder.status) || salesOrder.approvalStatus !== 'Approved') {
      throw receiptError('Select an approved sales order ready for fulfillment');
    }
    if (await DeliveryChallan.exists({ ...buildTenantFilter(orgId), salesOrderId: salesOrder._id, status: 'Delivered' }).session(session)) {
      throw receiptError('Reconcile the delivery challan already issued for this sales order');
    }
    const warehouse = await activeTransferWarehouse(orgId, input.warehouseId, session);
    const orderId = String(salesOrder._id);
    const pkgId = new mongoose.Types.ObjectId();
    const allocations = await Package.find({
      ...buildTenantFilter(orgId), salesOrderId: { $in: [orderId, salesOrder._id] }, serialCustody: true,
      status: { $in: ['Allocated', 'Picked', 'Packed'] }
    }).select('items').session(session).lean();
    const reserved = new Map<string, number>();
    for (const record of allocations) {
      for (const line of record.items as IPackageItem[]) {
        if (line.salesOrderLineId) reserved.set(line.salesOrderLineId, (reserved.get(line.salesOrderLineId) || 0) + line.quantity);
      }
    }
    const lines: PackageLine[] = [];

    const submittedLines = new Set<string>();
    for (const selection of input.items) {
      const ordered = (salesOrder.items as SalesLine[]).find(line => String(line._id) === selection?.salesOrderLineId);
      const itemId = String(selection?.itemId || '');
      const bin = typeof selection?.bin === 'string' ? selection.bin.trim() : '';
      if (!ordered || String(ordered.item) !== itemId || ordered.isDropShip || !mongoose.isValidObjectId(itemId) ||
          !Number.isFinite(selection.quantity) || selection.quantity <= 0) {
        throw receiptError('Enter a valid quantity against its original stocked sales order line', 400);
      }
      const quantity = selection.quantity;
      const salesLineId = String(ordered._id);
      if (submittedLines.has(salesLineId)) throw receiptError('Select each sales order line once', 400);
      submittedLines.add(salesLineId);
      const allocated = (reserved.get(salesLineId) || 0) + quantity;
      if (allocated + (ordered.quantityFulfilled || 0) - ordered.quantity > 1e-9) {
        throw receiptError('Requested quantity exceeds the unallocated sales order quantity');
      }
      const item = await getItem(orgId, itemId, session);
      assertActiveStorageBin(warehouse, bin);
      const balance = binStock(item, input.warehouseId, bin);
      if (!balance || quantity - (balance.stockOnHand - (balance.committedStock || 0)) > 1e-9 ||
          quantity - currentItemStock(item) > 1e-9) throw receiptError('Insufficient uncommitted stock in ' + bin);
      let selectedSerials: string[] | undefined;
      if (item.trackingType === 'Serial') {
        const available = (item.serialNumbers || []).filter(serial =>
          serial.status === 'Available' && serial.warehouse === input.warehouseId && serial.bin === bin
        );
        selectedSerials = selectReceiptSerials(selection.serialNumbers, quantity, available.map(serial => serial.serialNo),
          'Serial is not available in the specified warehouse bin');
        const keys = new Set(selectedSerials.map(serialKey));
        for (const serial of available.filter(serial => keys.has(serialKey(serial.serialNo)))) {
          serial.status = 'Committed'; serial.packageId = String(pkgId); serial.salesOrderId = orderId;
        }
      } else if (selection.serialNumbers?.length) {
        throw receiptError('Only serial-tracked items can be allocated by serial number', 400);
      }
      let planned: { batchNo?: string; quantity: number }[] = [{ quantity }];
      if (item.trackingType === 'Batch') {
        try {
          planned = planBatchesFEFO(item.batches || [], input.warehouseId, bin, quantity, selection.batchNo)
            .map(({ batch, quantity: picked }) => {
              batch.committedQuantity = Number(((batch.committedQuantity || 0) + picked).toFixed(9));
              return { batchNo: batch.batchNo, quantity: picked };
            });
        } catch (error: any) { throw receiptError(error.message); }
      }
      balance.committedStock = Number(((balance.committedStock || 0) + quantity).toFixed(9));
      balance.availableStock = Math.max(0, balance.stockOnHand - balance.committedStock);
      await item.save({ session });
      reserved.set(salesLineId, allocated);
      for (const allocation of planned) lines.push({
        salesOrderLineId: salesLineId, itemId, name: item.name, sku: item.sku, quantity: allocation.quantity, bin, batchNo: allocation.batchNo, serialNumbers: selectedSerials
      });
    }
    if (!lines.some(line => line.serialNumbers?.length || line.batchNo) && !await hasTrackedStock(orgId, salesOrder.items, session)) {
      throw receiptError('Use the standard package workflow for an order without serial-tracked items');
    }
    // Fence this sales order against concurrently allocated packages, including different SKUs.
    await salesOrder.updateOne({ $set: { fulfillmentStatus: 'PartiallyFulfilled' } }, { session });
    const allocatedPackage = await new Package({
      _id: pkgId, orgId, companyId: orgId, packageNumber: 'PKG-' + String(pkgId).slice(-12).toUpperCase(),
      salesOrderId: orderId, salesOrderNumber: salesOrder.salesOrderNumber, customerId: salesOrder.customer,
      warehouseId: input.warehouseId, warehouse: warehouse.name, items: lines, serialCustody: true,
      allocationRequestId: input.requestId, allocationRequestHash: requestHash,
      status: 'Allocated', notes: input.notes, carrier: input.carrier, dimensions: input.dimensions, weightKg: input.weightKg
    }).save({ session });
    await syncSerialFulfillment(orgId, orderId, salesOrder.salesOrderNumber, session);
    return allocatedPackage;
  });
}

export async function progressSerializedPackage(orgId: string, id: string, action: 'pick' | 'pack' | 'cancel',
  input: { items?: { salesOrderLineId: string; serialNumbers?: string[]; batchNo?: string; quantity?: number }[] }, actor: WarehouseActor) {
  return mongoose.connection.transaction(async session => {
    const pkg = await Package.findOne({ ...scopedIdFilter(id, orgId), serialCustody: true }).session(session);
    if (!pkg) throw receiptError('Serialized package not found', 404);
    const target = { pick: 'Picked', pack: 'Packed', cancel: 'Cancelled' }[action];
    if (pkg.status === target) return pkg;
    if ((action === 'pick' && pkg.status !== 'Allocated') || (action === 'pack' && pkg.status !== 'Picked') ||
        (action === 'cancel' && !['Allocated', 'Picked', 'Packed'].includes(pkg.status))) {
      throw receiptError('This package cannot advance from its current status');
    }
    const confirmations = new Map<string, { serialNumbers: string[]; quantity?: number }>();
    if (action === 'pick') {
      if (!Array.isArray(input.items)) throw receiptError('Confirm the physically picked serials', 400);
      for (const line of input.items) {
        if (!line || typeof line.salesOrderLineId !== 'string' || confirmations.has(line.salesOrderLineId + '/' + (line.batchNo || ''))) {
          throw receiptError('Confirm each picked sales order line once', 400);
        }
        confirmations.set(line.salesOrderLineId + '/' + (line.batchNo || ''), { serialNumbers: readSerialNumbers(line.serialNumbers || []), quantity: line.quantity });
      }
    }
    for (const line of pkg.items as PackageLine[]) {
      const item = await getItem(orgId, String(line.itemId), session);
      const bin = binStock(item, String(pkg.warehouseId), line.bin);
      if (!bin || bin.committedStock < line.quantity - 1e-9) throw receiptError('Reconcile the committed warehouse stock');
      const keys = new Set((line.serialNumbers || []).map(serialKey));
      if (action === 'pick' && keys.size > 0) {
        selectReceiptSerials(confirmations.get(line.salesOrderLineId + '/')?.serialNumbers, keys.size, line.serialNumbers || [],
          'Confirm every allocated serial was physically picked');
      }
      if (action === 'pick' && line.batchNo && confirmations.get(line.salesOrderLineId + '/' + line.batchNo)?.quantity !== line.quantity) {
        throw receiptError('Confirm the physically picked quantity for every allocated batch');
      }
      const serials = (item.serialNumbers || []).filter(serial => keys.has(serialKey(serial.serialNo)) &&
        serial.packageId === id && serial.status === 'Committed' && serial.warehouse === String(pkg.warehouseId) && serial.bin === line.bin);
      if (serials.length !== keys.size) throw receiptError('Reconcile original package serial custody');
      if (action === 'cancel') {
        if (line.batchNo) {
          const batch = item.batches?.find(entry => entry.batchNo === line.batchNo && entry.warehouse === String(pkg.warehouseId) && entry.bin === line.bin);
          if (!batch || (batch.committedQuantity || 0) < line.quantity - 1e-9) throw receiptError('Reconcile the committed batch');
          batch.committedQuantity = Math.max(0, Number(((batch.committedQuantity || 0) - line.quantity).toFixed(9)));
        }
        for (const serial of serials) {
          serial.status = 'Available'; serial.packageId = undefined; serial.salesOrderId = undefined;
        }
        bin.committedStock = Math.max(0, Number((bin.committedStock - line.quantity).toFixed(9)));
        bin.availableStock = Math.max(0, bin.stockOnHand - bin.committedStock);
        await item.save({ session });
      }
      if (action === 'pick' || action === 'pack') {
        await new StockLedger({
          orgId, companyId: orgId, itemId: item._id, itemName: item.name, warehouseId: String(pkg.warehouseId),
          fromLocation: { type: action === 'pick' ? 'STORAGE_BIN' : 'PICKING', code: line.bin },
          toLocation: { type: action === 'pick' ? 'PICKING' : 'PACKAGE', code: pkg.packageNumber },
          bucketFrom: 'COMMITTED', bucketTo: 'COMMITTED', quantity: line.quantity, batchNumber: line.batchNo, serialNumbers: line.serialNumbers,
          referenceDocType: action === 'pick' ? 'PICK' : 'PACKAGE', referenceDocNumber: pkg.packageNumber, actor
        }).save({ session });
      }
    }
    pkg.status = target;
    await pkg.save({ session });
    await syncSerialFulfillment(orgId, String(pkg.salesOrderId), pkg.salesOrderNumber, session);
    return pkg;
  });
}

export async function dispatchSerializedPackage(orgId: string, id: string, input: {
  carrier?: string; trackingNumber?: string; trackingUrl?: string; shippingMethod?: string; shippingCost?: number; notes?: string;
}, actor: WarehouseActor) {
  return mongoose.connection.transaction(async session => {
    const pkg = await Package.findOne({ ...scopedIdFilter(id, orgId), serialCustody: true }).session(session);
    if (!pkg) throw receiptError('Package not found', 404);
    if (pkg.shipmentId) {
      const shipment = await Shipment.findOne(scopedIdFilter(pkg.shipmentId, orgId)).session(session);
      if (shipment) return shipment;
      throw receiptError('Reconcile the shipment already linked to this package');
    }
    if (pkg.status !== 'Packed') throw receiptError('Pick and pack the allocated goods before dispatch');
    const order = await SalesOrder.findOne(scopedIdFilter(String(pkg.salesOrderId), orgId)).session(session);
    if (!order || ['Cancelled', 'Draft'].includes(order.status)) throw receiptError('The sales order is no longer available for dispatch');
    const shipmentId = new mongoose.Types.ObjectId();
    const shipmentNumber = 'SHP-' + String(shipmentId).slice(-12).toUpperCase();
    for (const line of pkg.items as PackageLine[]) {
      const orderLine = (order.items as SalesLine[]).find(entry => String(entry._id) === line.salesOrderLineId);
      if (!orderLine || String(orderLine.item) !== String(line.itemId) ||
          (orderLine.quantityFulfilled || 0) + line.quantity - orderLine.quantity > 1e-9) {
        throw receiptError('The package exceeds the outstanding sales order quantity');
      }
      const item = await getItem(orgId, String(line.itemId), session);
      const balance = binStock(item, String(pkg.warehouseId), line.bin);
      const total = currentItemStock(item);
      if (!balance || line.quantity - Math.min(balance.committedStock, balance.stockOnHand, total) > 1e-9) {
        throw receiptError('Reconcile the stock committed to this package');
      }
      const keys = new Set((line.serialNumbers || []).map(serialKey));
      const serials = (item.serialNumbers || []).filter(serial => keys.has(serialKey(serial.serialNo)) && serial.packageId === id &&
        serial.status === 'Committed' && serial.warehouse === String(pkg.warehouseId) && serial.bin === line.bin);
      if (serials.length !== keys.size || (item.trackingType === 'Serial' && keys.size !== line.quantity)) {
        throw receiptError('Reconcile the original package serial allocation');
      }
      if (line.batchNo) {
        const batch = item.batches?.find(entry => entry.batchNo === line.batchNo && isBatchAvailable(entry) &&
          entry.warehouse === String(pkg.warehouseId) && entry.bin === line.bin);
        if (!batch || line.quantity > Math.min(batch.committedQuantity || 0, batch.quantity) + 1e-9) {
          throw receiptError('Reconcile the stock committed on the package batch');
        }
        batch.quantity = Math.max(0, Number((batch.quantity - line.quantity).toFixed(9)));
        batch.committedQuantity = Math.max(0, Number(((batch.committedQuantity || 0) - line.quantity).toFixed(9)));
      }
      for (const serial of serials) serial.status = 'Sold';
      balance.committedStock = Math.max(0, Number((balance.committedStock - line.quantity).toFixed(9)));
      balance.stockOnHand = Math.max(0, Number((balance.stockOnHand - line.quantity).toFixed(9)));
      balance.availableStock = Math.max(0, balance.stockOnHand - balance.committedStock);
      setItemStock(item, total - line.quantity);
      const cost = await consumeInventoryCost(orgId, String(item._id), {
        key: 'shipment:' + String(shipmentId) + ':' + line.salesOrderLineId + ':' + (line.batchNo || ''),
        type: 'Shipment', id: String(shipmentId), date: new Date(), actorId: actor.userId || ''
      }, { quantity: line.quantity, physicalStockBefore: total, batchNumber: line.batchNo,
        salesOrderId: String(order._id), serialNumbers: line.serialNumbers }, session);
      await item.save({ session });
      const value = cost.valueMinor / 100, rate = value / line.quantity;
      await new StockLedger({
        orgId, companyId: orgId, itemId: item._id, itemName: item.name, warehouseId: String(pkg.warehouseId),
        fromLocation: { type: 'PACKAGE', code: pkg.packageNumber }, toLocation: { type: 'CUSTOMER', code: String(order.customer) },
        bucketFrom: 'COMMITTED', bucketTo: 'DISPATCHED_COGS', quantity: line.quantity, batchNumber: line.batchNo, serialNumbers: line.serialNumbers,
        referenceDocType: 'SHIPMENT', referenceDocNumber: shipmentNumber, valuationRate: rate,
        totalValuation: value, costMovementId: cost._id, actor
      }).save({ session });
      orderLine.quantityFulfilled = Number(((orderLine.quantityFulfilled || 0) + line.quantity).toFixed(9));
    }
    const linkedItems = order.items.filter(line => line.item && !line.isDropShip);
    const serviceItems = await Item.find({
      ...buildTenantFilter(orgId), _id: { $in: linkedItems.map(line => line.item) }, type: 'service'
    }).select('_id').session(session).lean();
    const services = new Set(serviceItems.map(item => String(item._id)));
    const stockLines = linkedItems.filter(line => !services.has(String(line.item)));
    order.fulfillmentStatus = stockLines.every(line => (line.quantityFulfilled || 0) >= line.quantity) ? 'Fulfilled' : 'PartiallyFulfilled';
    await order.save({ session });
    pkg.status = 'Shipped';
    pkg.shipmentId = String(shipmentId);
    pkg.carrier = input.carrier || pkg.carrier;
    pkg.trackingNumber = input.trackingNumber || '';
    await pkg.save({ session });
    await syncSerialFulfillment(orgId, String(order._id), order.salesOrderNumber, session, order.fulfillmentStatus === 'Fulfilled');
    return new Shipment({
      _id: shipmentId, orgId, companyId: orgId, serialCustody: true, shipmentNumber, packageId: id,
      packageNumber: pkg.packageNumber, salesOrderId: order._id, customerId: order.customer, status: 'Shipped',
      carrier: pkg.carrier, trackingNumber: pkg.trackingNumber, trackingUrl: input.trackingUrl,
      shippingMethod: input.shippingMethod, shippingCost: input.shippingCost, notes: input.notes,
      items: (pkg.items as IPackageItem[]).map(line => ({ item: line.itemId, quantity: line.quantity, batchNo: line.batchNo, serialNumbers: line.serialNumbers }))
    }).save({ session });
  });
}
