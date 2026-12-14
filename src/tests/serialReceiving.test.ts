import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import InboundSerial from '../domains/inventory/models/InboundSerial';
import Item from '../domains/inventory/models/Item';
import PurchaseOrder from '../domains/inventory/models/PurchaseOrder';
import Putaway from '../domains/inventory/models/Putaway';
import StockLedger from '../domains/inventory/models/StockLedger';
import SupplierReturn from '../domains/inventory/models/SupplierReturn';
import Vendor from '../domains/inventory/models/Vendor';
import Warehouse from '../domains/inventory/models/Warehouse';
import {
  confirmPurchaseReceiptPrint, inspectPurchaseReceipt, receivePurchaseOrder
} from '../domains/inventory/services/PurchaseReceivingService';
import {
  completeReceivingPutaway, createReceivingPutaway, getReceivingPutawayLines
} from '../domains/inventory/services/ReceivingPutawayService';
import {
  createSupplierReturn, getSupplierReturns, transitionSupplierReturn
} from '../domains/inventory/services/SupplierReturnService';

const mongoUri = process.env.ERP_TEST_MONGO_URI;

test('serial receiving keeps each unit in its own QC, storage, or supplier dispatch path', { skip: !mongoUri }, async () => {
  assert.match(mongoUri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//, 'Use an isolated local MongoDB replica set');
  const orgId = new mongoose.Types.ObjectId().toString();
  const actor = { userId: new mongoose.Types.ObjectId().toString(), name: 'QA warehouse lead', role: 'Admin' };
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_serial_receiving_' + orgId });

  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([InboundSerial.init(), Item.init(), Putaway.init(), StockLedger.init(), SupplierReturn.init()]);
    await mongoose.connection.db!.createCollection('purchasereceives');
    const item = await Item.create({
      orgId, name: 'Serial-tracked unit', sku: 'QA-SERIAL', trackingType: 'Serial', stock: 1, stockOnHand: 1,
      serialNumbers: [{ serialNo: 'Existing-1', status: 'Available' }]
    });
    const vendor = await Vendor.create({ orgId, displayName: 'QA supplier' });
    const wh = await Warehouse.create({
      orgId, name: 'QA warehouse', code: 'QA-WH',
      bins: [{ binCode: 'BIN-A', name: 'A' }, { binCode: 'BIN-B', name: 'B' }]
    });
    const createPO = (suffix: string, count = 1) => PurchaseOrder.create({
      orgId, poNumber: 'PO-SERIAL-' + suffix, vendorId: vendor._id, orderDate: new Date(), status: 'Issued',
      lineItems: Array.from({ length: count }, () => ({
        itemId: item._id, account: 'Inventory Asset', quantity: 10, rate: 12, amount: 120
      })),
      subTotal: 120 * count, totalAmount: 120 * count
    });
    const order = await createPO('A', 2);
    const other = await createPO('B');
    const receive = (po: typeof order, serialNumbers?: string[], received = serialNumbers?.length ?? 1, requestId?: string) =>
      receivePurchaseOrder(orgId, {
        purchaseOrderId: String(po._id), stagingDock: 'DOCK-A', requestId,
        items: [{ purchaseOrderLineId: String(po.lineItems[0]._id), received, serialNumbers }]
      }, actor.userId);

    await assert.rejects(receive(order), /Enter serial numbers/);
    await assert.rejects(receive(order, ['S-1'], 1.5), /exactly one/);
    await assert.rejects(receive(order, [' S-1 ', 's-1']), /Duplicate serial/);
    await assert.rejects(receive(order, ['existing-1']), /already exists/);
    await assert.rejects(receivePurchaseOrder(orgId, {
      purchaseOrderId: String(order._id),
      items: order.lineItems.map((line: { _id: unknown }) => ({
        purchaseOrderLineId: String(line._id), received: 1, serialNumbers: ['Cross-Line']
      }))
    }, actor.userId), /more than one receipt line/);
    assert.equal(await InboundSerial.countDocuments({ orgId }), 0);

    const receipt = await receive(order, ['S-1', 'S-2', 'S-3', 'S-4'], 4, 'intake-1');
    assert.equal(String((await receive(order, ['s-1', 'S-2', 'S-3', 'S-4'], 4, 'intake-1'))._id), String(receipt._id));
    await assert.rejects(receive(order, ['S-1', 'S-2', 'S-3', 'different'], 4, 'intake-1'), /different serial receipt/);
    const receiptId = String(receipt._id);
    const receiptLineId = receipt.items[0].lineId;
    const inspect = (serials: string[]) => inspectPurchaseReceipt(orgId, receiptId, [{
      receiptLineId, accepted: 2, rejected: 2, acceptedSerialNumbers: serials
    }], actor.userId, false, actor);
    assert.equal(await InboundSerial.countDocuments({ orgId, status: 'Pending Inspection' }), 4);
    assert.equal((await Item.findById(item._id))!.stock, 1);
    assert.deepEqual(await getReceivingPutawayLines(orgId, receiptId), []);
    await assert.rejects(getReceivingPutawayLines('other-tenant', receiptId), /not found/);
    await assert.rejects(inspect(['S-1', 'S-2']), /print/i);
    await confirmPurchaseReceiptPrint(orgId, receiptId, actor.userId);
    await assert.rejects(inspect(['S-1', 'unknown']), /not on this receipt line/);
    const inspected = await inspect(['s-1', 's-2']);
    assert.deepEqual(inspected.items[0].acceptedSerialNumbers, ['S-1', 'S-2']);
    assert.deepEqual(inspected.items[0].rejectedSerialNumbers, ['S-3', 'S-4']);

    const assign = (serial: string, targetBin = 'BIN-A') => createReceivingPutaway(orgId, {
      purchaseReceive: receiptId, receiptLineId, warehouseId: String(wh._id), targetBin, quantity: 1, serialNumbers: [serial]
    });
    await assert.rejects(assign('S-3'), /not accepted/);
    const task = await assign('s-1');
    await assert.rejects(assign('S-1'), /already assigned/);
    const unassigned = await getReceivingPutawayLines(orgId, receiptId);
    assert.deepEqual(unassigned[0].availableSerialNumbers, ['S-2']);
    assert.equal((await Item.findById(item._id))!.stock, 1);
    await Promise.all([
      completeReceivingPutaway(orgId, String(task._id), actor),
      completeReceivingPutaway(orgId, String(task._id), actor)
    ]);
    const secondTask = await assign('S-2', 'BIN-B');
    await completeReceivingPutaway(orgId, String(secondTask._id), actor);
    const stored = (await Item.findById(item._id))!;
    assert.equal(stored.stock, 3);
    assert.deepEqual(stored.serialNumbers!.slice(1).map((serial: typeof stored.serialNumbers[number]) =>
      [serial.serialNo, serial.status, serial.warehouse, serial.bin]), [
      ['S-1', 'Available', String(wh._id), 'BIN-A'], ['S-2', 'Available', String(wh._id), 'BIN-B']
    ]);
    assert.equal(await InboundSerial.countDocuments({ orgId, status: 'Stored' }), 2);
    assert.equal(await StockLedger.countDocuments({ purchaseReceiveId: receiptId, referenceDocType: 'PUTAWAY' }), 2);

    const submitReturn = (serial: string) => createSupplierReturn(orgId, receiptId, {
      requestId: 'serial-return-1', reason: 'QC failed', items: [{ receiptLineId, quantity: 1, serialNumbers: [serial] }]
    }, actor);
    await assert.rejects(submitReturn('S-1'), /not rejected on this GRN line/);
    const returned = await submitReturn('s-3');
    assert.deepEqual((await getSupplierReturns(orgId, receiptId)).lines[0].availableSerialNumbers, ['S-4']);
    await assert.rejects(receive(other, ['S-3']), /already registered/);
    const dispatch = () =>
      transitionSupplierReturn(orgId, receiptId, String(returned._id), 'dispatch', 'CARRIER-QA', actor);
    await dispatch();
    await dispatch();
    const history = await StockLedger.find({ orgId, purchaseReceiveId: receiptId }).lean();
    assert.equal(history.filter(entry => entry.referenceDocType === 'SUPPLIER_RETURN').length, 1);
    for (const [bucket, serials] of [
      ['INBOUND_DOCK', ['S-1', 'S-2', 'S-3', 'S-4']],
      ['QUARANTINE_QC', ['S-3', 'S-4']],
      ['RETURNED_TO_SUPPLIER', ['S-3']]
    ] as const) {
      assert.deepEqual(history.find(entry => entry.bucketTo === bucket)?.serialNumbers, serials);
    }
    await receive(other, ['S-3']);
    await assert.rejects(receive(other, ['S-4']), /already registered/);
    await assert.rejects(receive(other, ['S-1']), /already exists/);

    const race = await Promise.allSettled([receive(order, ['RACE-1']), receive(other, ['race-1'])]);
    assert.equal(race.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(await InboundSerial.countDocuments({ orgId, serialKey: 'RACE-1' }), 1);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
