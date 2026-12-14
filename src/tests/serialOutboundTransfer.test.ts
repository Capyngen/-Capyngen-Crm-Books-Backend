import { recordInventoryCost } from '../domains/inventory/services/InventoryCostService';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import Item from '../domains/inventory/models/Item';
import Warehouse from '../domains/inventory/models/Warehouse';
import StockLedger from '../domains/inventory/models/StockLedger';
import TransferOrder from '../domains/inventory/models/TransferOrder';
import FulfillmentOrder from '../domains/inventory/models/FulfillmentOrder';
import Package from '../domains/inventory/models/Package';
import Shipment from '../domains/inventory/models/Shipment';
import SalesReturn from '../domains/inventory/models/SalesReturn';
import SalesOrder from '../domains/billing/models/SalesOrder';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import { dispatchWarehouseTransfer, receiveWarehouseTransfer, reportTransferShortage } from '../domains/inventory/services/WarehouseTransferService';
import { allocateSerializedPackage, dispatchSerializedPackage, progressSerializedPackage, serializedPickOptions } from '../domains/inventory/services/OutboundSerialService';
import { authorizeSerializedReturn, receiveSerializedCustomerReturn } from '../domains/inventory/services/SerializedCustomerReturnService';

const mongoUri = process.env.ERP_TEST_MONGO_URI;

test('serialized custody follows warehouse transfer, allocation, physical dispatch, and customer return', { skip: !mongoUri }, async () => {
  assert.match(mongoUri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//, 'Use an isolated local MongoDB replica set');
  const orgId = new mongoose.Types.ObjectId().toString();
  const actor = { userId: new mongoose.Types.ObjectId().toString(), name: 'Warehouse QA', role: 'Admin' };
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_serial_dispatch_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([Item.init(), Warehouse.init(), StockLedger.init(), TransferOrder.init(), Package.init(), FulfillmentOrder.init(), Shipment.init(), SalesReturn.init(), SalesOrder.init()]);
    const source = await Warehouse.create({ orgId, name: 'Source', code: 'S', bins: [{ binCode: 'SRC-A', name: 'Source bin' }] });
    const target = await Warehouse.create({ orgId, name: 'Target', code: 'T', bins: [{ binCode: 'DST-A', name: 'Storage' }] });
    const from = String(source._id), to = String(target._id);
    const item = await Item.create({
      orgId, name: 'Serial QA', sku: 'QA-UNIT', trackingType: 'Serial', purchaseRate: 12.5, stock: 2, stockOnHand: 2,
      warehouseStock: [{ warehouse: from, bin: 'SRC-A', stockOnHand: 2, availableStock: 2 }],
      serialNumbers: ['SN-1', 'SN-2'].map(serialNo => ({ warehouse: from, bin: 'SRC-A', status: 'Available', serialNo }))
    });
    const openingCost = (costItem: { _id: unknown }, quantity: number, warehouseId: string, batchNumber?: string) =>
      mongoose.connection.transaction(session => recordInventoryCost(orgId, String(costItem._id), {
        key: 'qa-opening', type: 'QA reconciled opening', id: String(costItem._id), date: new Date('2026-01-01'), actorId: 'qa'
      }, { quantity, valueMinor: quantity * 1250, warehouseId, batchNumber }, session));
    await openingCost(item, 2, from);
    const order = await TransferOrder.create({
      orgId, transferNumber: 'QA-TRANSFER', fromWarehouse: from, toWarehouse: to,
      items: [{ item: item._id, quantity: 2, fromBin: 'SRC-A', toBin: 'DST-A', serialNumbers: ['sn-1', 'SN-2'] }]
    });
    const id = String(order._id);
    const stock = () => Item.findById(item._id);
    await assert.rejects(receiveWarehouseTransfer(orgId, id, {}, actor), /Dispatch the transfer/);
    await Promise.all([
      dispatchWarehouseTransfer(orgId, id, {}, actor, true),
      dispatchWarehouseTransfer(orgId, id, {}, actor, true)
    ]);
    assert.equal((await stock())?.stock, 0);
    assert.equal((await stock())?.serialNumbers[0].status, 'In Transit');
    assert.equal(await StockLedger.countDocuments({ orgId, referenceDocType: 'TRANSFER_ORDER' }), 1);
    const receive = (requestId: string, serial: string) => receiveWarehouseTransfer(orgId, id, {
      requestId, items: [{ lineId: String(order.items[0]._id), quantity: 1, serialNumbers: [serial] }]
    }, actor);
    await assert.rejects(receive('invalid', 'WRONG'), /not outstanding/);
    const partial = await receive('partial', 'sn-1');
    assert.equal(partial.status, 'In Transit');
    assert.equal(partial.items[0].receivedQuantity, 1);
    await receive('partial', 'SN-1');
    assert.equal((await stock())?.stock, 1);
    await assert.rejects(receive('partial', 'SN-2'), /different transfer receipt/);
    await assert.rejects(receive('duplicate', 'SN-1'), /not outstanding/);
    const exception = { requestId: 'missing-2', reason: 'Package count short at receiving',
      items: [{ lineId: String(order.items[0]._id), serialNumbers: ['sn-2'] }] };
    await reportTransferShortage(orgId, id, exception, actor);
    assert.equal((await reportTransferShortage(orgId, id, exception, actor)).shortageReports.length, 1);
    assert.equal((await stock())?.serialNumbers[1].status, 'In Transit');
    assert.equal((await receive('final', 'SN-2')).status, 'Received');
    assert.equal((await stock())?.stock, 2);
    const transit = await LedgerEntry.find({ orgId, transactionType: { $in: ['TransferDispatch', 'TransferReceipt'] } }).sort({ date: 1 }).lean();
    assert.equal(transit.length, 3);
    assert.equal(transit[0].lines[0].debit, 25);
    assert.equal(transit.slice(1).reduce((total, receipt) => total + receipt.lines[1].credit, 0), 25);

    const batchItem = await Item.create({
      orgId, name: 'Lot QA item', sku: 'QA-LOT', trackingType: 'Batch', stock: 3, stockOnHand: 3,
      warehouseStock: [{ warehouse: to, bin: 'DST-A', stockOnHand: 3, availableStock: 3 }],
      batches: [{ batchNo: 'LOT-1', warehouse: to, bin: 'DST-A', status: 'Active', quantity: 3 }]
    });
    await openingCost(batchItem, 3, to, 'LOT-1');
    const customer = new mongoose.Types.ObjectId();
    const sales = await SalesOrder.create({
      orgId, customer, salesOrderNumber: 'QA-SERIAL-SO', status: 'Confirmed', approvalStatus: 'Approved',
      items: [{ item: item._id, quantity: 2, rate: 20, amount: 40 },
        { item: batchItem._id, quantity: 1, rate: 6, amount: 6 }], subTotal: 46, total: 46
    });
    const salesOrderId = String(sales._id);
    const wave = await FulfillmentOrder.create({
      orgId, waveNumber: 'SERIAL-WAVE', salesOrderId, salesOrderNumber: sales.salesOrderNumber, stage: 'To Pick'
    });
    const salesOrderLineId = String(sales.get('items.0._id'));
    const allocate = (serialNumbers: string[]) => allocateSerializedPackage(orgId, { salesOrderId, warehouseId: to,
      items: [{ salesOrderLineId, itemId: String(item._id), bin: 'DST-A', quantity: serialNumbers.length, serialNumbers }]
    });
    const competing = await Promise.allSettled([allocate(['SN-1']), allocate(['sn-1'])]);
    assert.equal(competing.filter(result => result.status === 'fulfilled').length, 1);
    const packageOne = competing.find(result => result.status === 'fulfilled')!.value;
    const id1 = String(packageOne._id);
    assert.equal((await stock())?.stock, 2);
    await assert.rejects(dispatchSerializedPackage(orgId, id1, {}, actor), /Pick and pack/);
    await assert.rejects(progressSerializedPackage(orgId, id1, 'pick', {
      items: [{ salesOrderLineId, serialNumbers: ['SN-2'] }]
    }, actor), /physically picked/);
    await progressSerializedPackage(orgId, id1, 'pick', { items: [{ salesOrderLineId, serialNumbers: ['sn-1'] }] }, actor);
    await progressSerializedPackage(orgId, id1, 'pack', {}, actor);
    assert.equal((await FulfillmentOrder.findById(wave._id))?.stage, 'Packed');
    const two = await allocate(['SN-2']);
    await progressSerializedPackage(orgId, String(two._id), 'cancel', {}, actor);
    assert.equal((await stock())?.serialNumbers.find((line: { serialNo: string }) => line.serialNo === 'SN-2').status, 'Available');
    const [dispatched, repeated] = await Promise.all([
      dispatchSerializedPackage(orgId, id1, { trackingNumber: 'QA-AWB' }, actor),
      dispatchSerializedPackage(orgId, id1, { trackingNumber: 'QA-AWB' }, actor)
    ]);
    assert.equal(String(dispatched._id), String(repeated._id));
    assert.equal((await stock())?.stock, 1);
    assert.equal(await StockLedger.countDocuments({ orgId, referenceDocType: 'SHIPMENT' }), 1);
    const three = await allocate(['SN-2']);
    await progressSerializedPackage(orgId, String(three._id), 'pick', { items: [{ salesOrderLineId, serialNumbers: ['SN-2'] }] }, actor);
    await progressSerializedPackage(orgId, String(three._id), 'pack', {}, actor);
    await dispatchSerializedPackage(orgId, String(three._id), {}, actor);
    assert.equal((await SalesOrder.findById(sales._id))?.fulfillmentStatus, 'PartiallyFulfilled');
    const batchPackage = await allocateSerializedPackage(orgId, { salesOrderId, warehouseId: to, items: [{
      salesOrderLineId: String(sales.get('items.1._id')), itemId: String(batchItem._id), bin: 'DST-A', quantity: 1, batchNo: 'LOT-1'
    }] });
    assert.equal((await Item.findById(batchItem._id))?.batches[0].committedQuantity, 1);
    const batchId = String(batchPackage._id);
    await assert.rejects(progressSerializedPackage(orgId, batchId, 'pick', { items: [] }, actor), /physically picked quantity/);
    await progressSerializedPackage(orgId, batchId, 'pick', { items: [{ salesOrderLineId: String(sales.get('items.1._id')), batchNo: 'LOT-1', quantity: 1 }] }, actor);
    await progressSerializedPackage(orgId, batchId, 'pack', {}, actor);
    await dispatchSerializedPackage(orgId, batchId, {}, actor);
    const dispatchedBatch = (await Item.findById(batchItem._id))?.batches[0];
    assert.equal(dispatchedBatch?.committedQuantity, 0);
    assert.equal(dispatchedBatch?.quantity, 2);
    assert.equal((await SalesOrder.findById(sales._id))?.fulfillmentStatus, 'Fulfilled');
    assert.equal((await FulfillmentOrder.findById(wave._id))?.stage, 'Shipped');

    const authorize = (serialNumbers: string[]) => authorizeSerializedReturn(orgId, { salesOrderId, warehouseId: from,
      items: [{ itemId: String(item._id), quantity: serialNumbers.length, name: item.name, serialNumbers }]
    });
    await assert.rejects(authorize(['NOT-SOLD']), /not shipped/);
    const rma = await authorize(['SN-1', 'SN-2']);
    await assert.rejects(authorize(['SN-1']), /already on another RMA/);
    const decisions = { serials: [
      { itemId: String(item._id), serial: 'SN-1', condition: 'Restockable (Good)' as const, bin: 'SRC-A' },
      { itemId: String(item._id), serial: 'SN-2', condition: 'Warranty Repair' as const }
    ] };
    const decision = await receiveSerializedCustomerReturn(orgId, String(rma._id), decisions, actor);
    assert.equal(decision.status, 'Received & Held');
    await receiveSerializedCustomerReturn(orgId, String(rma._id), decisions, actor);
    assert.equal((await stock())?.stock, 1);
    assert.deepEqual((await stock())?.serialNumbers.map((line: { status: string }) => line.status), ['Available', 'Damaged']);
    assert.equal(await StockLedger.countDocuments({ orgId, referenceDocType: 'SALES_RETURN' }), 2);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});


test('batch-only fulfillment reserves FEFO lots, confirms picks and dispatches exactly once', { skip: !mongoUri }, async () => {
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_fefo_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    const warehouse = await Warehouse.create({ orgId, name: 'QA FEFO', code: 'FEFO', bins: [{ binCode: 'A', name: 'Active storage' }] });
    const warehouseId = String(warehouse._id);
    const future = (days: number) => new Date(Date.now() + days * 86400_000).toISOString();
    const item = await Item.create({ orgId, name: 'QA FEFO stock', sku: 'QA-FEFO', trackingType: 'Batch', stock: 8, stockOnHand: 8,
      warehouseStock: [{ warehouse: warehouseId, bin: 'A', stockOnHand: 8, availableStock: 8 }],
      batches: [
        { batchNo: 'LATE', expiryDate: future(30), quantity: 5, warehouse: warehouseId, bin: 'A', status: 'Active' },
        { batchNo: 'EARLY', expiryDate: future(10), quantity: 3, warehouse: warehouseId, bin: 'A', status: 'Active' }
      ] });
    for (const [batchNumber, quantity] of [['EARLY', 3], ['LATE', 5]] as const) {
      await mongoose.connection.transaction(session => recordInventoryCost(orgId, String(item._id), {
        key: 'qa-opening-' + batchNumber, type: 'QA reconciled opening', id: String(item._id), date: new Date('2026-01-01'), actorId: 'qa'
      }, { quantity, valueMinor: quantity * 1000, batchNumber }, session));
    }
    const order = await SalesOrder.create({ orgId, customer: new mongoose.Types.ObjectId(), salesOrderNumber: 'QA-FEFO-SO', status: 'Confirmed', approvalStatus: 'Approved',
      items: [{ item: item._id, quantity: 5, rate: 10, amount: 50 }], subTotal: 50, total: 50 });
    const salesOrderId = String(order._id), lineId = String(order.get('items.0._id'));
    const options = await serializedPickOptions(orgId, salesOrderId, warehouseId);
    assert.deepEqual(options[0].bins[0].batches.map(batch => batch.batchNo), ['EARLY', 'LATE']);
    const allocationInput = { salesOrderId, warehouseId, requestId: 'qa-fefo-allocation',
      items: [{ salesOrderLineId: lineId, itemId: String(item._id), name: item.name, bin: 'A', quantity: 5 }] };
    const pkg = await allocateSerializedPackage(orgId, allocationInput);
    assert.equal(String((await allocateSerializedPackage(orgId, allocationInput))._id), String(pkg._id));
    assert.deepEqual(pkg.items.map((line: any) => [line.batchNo, line.quantity]), [['EARLY', 3], ['LATE', 2]]);
    assert.equal((await Item.findById(item._id))?.stock, 8);
    const actor = { userId: 'qa', name: 'QA', role: 'Warehouse operator' }, id = String(pkg._id);
    await assert.rejects(progressSerializedPackage(orgId, id, 'pick', { items: [] }, actor), /physically picked quantity/);
    await progressSerializedPackage(orgId, id, 'pick', { items: [
      { salesOrderLineId: lineId, batchNo: 'EARLY', quantity: 3 }, { salesOrderLineId: lineId, batchNo: 'LATE', quantity: 2 }
    ] }, actor);
    await progressSerializedPackage(orgId, id, 'pack', {}, actor);
    const shipments = await Promise.all([dispatchSerializedPackage(orgId, id, {}, actor), dispatchSerializedPackage(orgId, id, {}, actor)]);
    assert.equal(String(shipments[0]._id), String(shipments[1]._id));
    const current = await Item.findById(item._id);
    assert.equal(current?.stock, 3);
    assert.deepEqual(current?.batches.map((batch: any) => [batch.batchNo, batch.quantity, batch.committedQuantity]), [['LATE', 3, 0], ['EARLY', 0, 0]]);
    assert.equal((await SalesOrder.findById(order._id))?.fulfillmentStatus, 'Fulfilled');
    assert.equal(await StockLedger.countDocuments({ orgId, referenceDocType: 'SHIPMENT' }), 2);
  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
