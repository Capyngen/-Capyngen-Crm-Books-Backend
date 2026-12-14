import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import mongoose from 'mongoose';
import Item from '../domains/inventory/models/Item';
import PurchaseOrder from '../domains/inventory/models/PurchaseOrder';
import Vendor from '../domains/inventory/models/Vendor';
import StockLedger from '../domains/inventory/models/StockLedger';
import SupplierReturn from '../domains/inventory/models/SupplierReturn';
import { Role } from '../domains/core/models/Role';
import { UserOrganization } from '../domains/core/models/UserOrganization';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import {
  confirmPurchaseReceiptPrint, getReceivablePurchaseOrder, inspectPurchaseReceipt, purchaseReceivesCollection, receivePurchaseOrder
} from '../domains/inventory/services/PurchaseReceivingService';
import {
  createReceiptSupplierReturn, listReceiptSupplierReturns, supplierReturnAction
} from '../domains/inventory/controllers/supplierReturnController';

const mongoUri = process.env.ERP_TEST_MONGO_URI;

test('supplier returns reserve rejected receipt quantities and dispatch them exactly once', { skip: !mongoUri }, async () => {
  assert.match(mongoUri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//, 'Use an isolated local MongoDB replica set');
  const orgId = new mongoose.Types.ObjectId().toString();
  const admin = { _id: new mongoose.Types.ObjectId().toString(), role: 'Admin', name: 'Warehouse lead' };
  const viewer = { _id: new mongoose.Types.ObjectId().toString(), role: 'Employee', name: 'Warehouse viewer' };
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_supplier_return_' + orgId });

  const app = express();
  app.use(express.json(), (req, _res, next) => {
    (req as any).org = { _id: req.get('x-test-org') || orgId };
    (req as any).user = req.get('x-test-role') === 'viewer' ? viewer : admin;
    next();
  });
  const path = '/receives/:id/supplier-returns';
  app.route(path).get(listReceiptSupplierReturns).post(createReceiptSupplierReturn);
  app.post(path + '/:returnId/dispatch', supplierReturnAction('dispatch'));
  app.post(path + '/:returnId/acknowledge', supplierReturnAction('acknowledge'));
  app.post(path + '/:returnId/cancel', supplierReturnAction('cancel'));
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) =>
    res.status(error.statusCode || 500).json({ message: error.message }));
  const server = await new Promise<ReturnType<typeof app.listen>>(resolve => {
    const running = app.listen(0, '127.0.0.1', () => resolve(running));
  });
  const { port } = server.address() as { port: number };
  const call = async (method: string, url: string, body?: object, role = 'admin', org = orgId) => {
    const response = await fetch('http://127.0.0.1:' + port + url, {
      method, headers: { 'content-type': 'application/json', 'x-test-role': role, 'x-test-org': org },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: response.status, body: await response.json() };
  };

  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([StockLedger.init(), SupplierReturn.init(), LedgerEntry.init(), Role.init(), UserOrganization.init()]);
    await mongoose.connection.db!.createCollection('purchasereceives');
    const readRole = await Role.create({
      orgId, name: 'Read receiving', permissions: { inventory: { purchases: { purchase_receives: { view: true } } } }
    });
    await UserOrganization.create({ orgId, userId: viewer._id, roleId: readRole._id, email: 'tester@example.test', status: 'Active' });
    const item = await Item.create({ orgId, name: 'Test batch item', sku: 'QA-RTV', trackingType: 'Batch', stock: 17, stockOnHand: 17 });
    const vendor = await Vendor.create({ orgId, displayName: 'Test supplier' });
    const order = await PurchaseOrder.create({
      orgId, vendorId: vendor._id, poNumber: 'PO-RTV', orderDate: new Date(), status: 'Issued',
      lineItems: [{ itemId: item._id, account: 'Inventory Asset', quantity: 10, rate: 10, amount: 100 }],
      subTotal: 100, totalAmount: 100
    });
    const purchaseOrderId = String(order._id);
    const receipt = await receivePurchaseOrder(orgId, {
      purchaseOrderId, stagingDock: 'D-1', items: [{ purchaseOrderLineId: String(order.lineItems[0]._id), received: 10, batchNumber: 'LOT-1' }]
    }, admin._id);
    const receiptId = String(receipt._id);
    const receiptLineId = receipt.items[0].lineId;
    const url = '/receives/' + receiptId + '/supplier-returns';
    const create = (requestId: string, quantity: number, role = 'admin') => call('POST', url, {
      requestId, resolution: 'Replacement', reason: 'Failed inbound quality inspection', supplierReference: 'RMA-1',
      items: [{ receiptLineId, quantity }]
    }, role);
    assert.equal((await create('before-qc', 1)).status, 409);
    await confirmPurchaseReceiptPrint(orgId, receiptId, admin._id);
    await inspectPurchaseReceipt(orgId, receiptId, [{ receiptLineId, accepted: 6, rejected: 4 }], admin._id, true);
    assert.equal(await StockLedger.countDocuments({ orgId, purchaseReceiveId: receiptId, bucketTo: 'QUARANTINE_QC' }), 1);
    assert.equal((await call('GET', url, undefined, 'admin', 'different-tenant')).status, 404);
    const readOnly = await call('GET', url, undefined, 'viewer');
    assert.equal(readOnly.status, 200);
    assert.deepEqual(readOnly.body.data.capabilities, { create: false, dispatch: false, cancel: false });
    assert.equal((await create('no-write', 1, 'viewer')).status, 403);
    assert.equal((await create('exceeds-rejected', 5)).status, 409);

    const cancelled = await create('cancel-me', 2);
    assert.equal(cancelled.status, 201, JSON.stringify(cancelled.body));
    assert.equal((await call('POST', url + '/' + cancelled.body.data._id + '/cancel', { reason: 'Carrier collection rescheduled' })).status, 200);
    const raced = await Promise.all([create('reserve-a', 3), create('reserve-b', 3)]);
    assert.deepEqual(raced.map(result => result.status).sort(), [201, 409]);
    const ready = raced.find(result => result.status === 201)!.body.data;
    assert.equal((await create(ready.requestId, 3)).body.data._id, ready._id);
    assert.equal((await create(ready.requestId, 2)).status, 409);
    assert.equal((await call('POST', url + '/' + ready._id + '/acknowledge', { reference: 'POD' })).status, 409);

    const financeRows = await LedgerEntry.countDocuments({ orgId });
    const dispatchUrl = url + '/' + ready._id + '/dispatch';
    assert.equal((await call('POST', dispatchUrl, { reference: 'HANDOVER-1' }, 'viewer')).status, 403);
    assert.equal((await call('POST', dispatchUrl, {})).status, 400);
    const dispatched = await Promise.all([
      call('POST', dispatchUrl, { reference: 'HANDOVER-1' }), call('POST', dispatchUrl, { reference: 'HANDOVER-1' })
    ]);
    assert.deepEqual(dispatched.map(result => result.status), [200, 200]);
    assert.equal((await call('POST', url + '/' + ready._id + '/cancel', { reason: 'Too late' })).status, 409);
    const move = await StockLedger.findOne({ orgId, referenceDocType: 'SUPPLIER_RETURN', referenceDocNumber: ready.returnNumber });
    assert.ok(move);
    assert.equal(move.quantity, 3);
    assert.equal(move.bucketFrom, 'QUARANTINE_QC');
    assert.equal(move.bucketTo, 'RETURNED_TO_SUPPLIER');
    assert.equal(move.batchNumber, 'LOT-1');
    assert.equal(move.purchaseReceiveLineId, receiptLineId);
    assert.equal(move.actor.userId, admin._id);
    assert.equal(await StockLedger.countDocuments({ orgId, referenceDocNumber: ready.returnNumber }), 1);
    assert.equal(await LedgerEntry.countDocuments({ orgId }), financeRows);
    assert.equal((await Item.findById(item._id))?.stock, 17);
    assert.equal((await getReceivablePurchaseOrder(orgId, purchaseOrderId)).lines[0].remaining, 4);

    const received = await call('POST', url + '/' + ready._id + '/acknowledge', { reference: 'POD-1' });
    assert.equal(received.body.data.status, 'Acknowledged');
    const summary = await call('GET', url);
    assert.equal(summary.body.data.lines[0].available, 1);
    assert.equal(summary.body.data.lines[0].reserved, 0);
    assert.equal(summary.body.data.lines[0].dispatched, 3);

    assert.equal((await getReceivablePurchaseOrder(orgId, purchaseOrderId, ready._id)).lines[0].remaining, 3);
    const replacement = await receivePurchaseOrder(orgId, {
      purchaseOrderId, replacementReturnId: ready._id,
      items: [{ purchaseOrderLineId: String(order.lineItems[0]._id), received: 1, batchNumber: 'LOT-REPLACED' }]
    }, admin._id);
    assert.equal(replacement.replacementSource, 'QC Rejected');
    assert.equal((await getReceivablePurchaseOrder(orgId, purchaseOrderId)).lines[0].remaining, 3);
    assert.equal((await getReceivablePurchaseOrder(orgId, purchaseOrderId, ready._id)).lines[0].remaining, 2);


    const older = await receivePurchaseOrder(orgId, {
      purchaseOrderId, items: [{ purchaseOrderLineId: String(order.lineItems[0]._id), received: 2, batchNumber: 'LOT-OLDER' }]
    }, admin._id);
    const olderId = String(older._id);
    const olderLine = older.items[0].lineId;
    await confirmPurchaseReceiptPrint(orgId, olderId, admin._id);
    await inspectPurchaseReceipt(orgId, olderId, [{ receiptLineId: olderLine, accepted: 0, rejected: 2 }], admin._id, false);
    // Model a previously inspected receipt that predates the custody ledger.
    await StockLedger.deleteMany({ orgId, purchaseReceiveId: olderId });
    await purchaseReceivesCollection().updateOne({ _id: older._id }, { $unset: { rejectedCustodyRecordedAt: '' } });
    const olderUrl = '/receives/' + olderId + '/supplier-returns';
    const olderReturns = await Promise.all(['old-a', 'old-b'].map(requestId => call('POST', olderUrl, {
      requestId, reason: 'Previously inspected goods', items: [{ receiptLineId: olderLine, quantity: 1 }]
    })));
    assert.deepEqual(olderReturns.map(result => result.status), [201, 201]);
    assert.equal(await StockLedger.countDocuments({ orgId, purchaseReceiveId: olderId, bucketTo: 'QUARANTINE_QC' }), 1);
    assert.equal((await call('GET', olderUrl)).body.data.lines[0].reserved, 2);

  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
