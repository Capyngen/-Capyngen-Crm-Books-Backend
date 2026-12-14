import InventoryCostMovement from '../domains/inventory/models/InventoryCostMovement';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import Item from '../domains/inventory/models/Item';
import Warehouse from '../domains/inventory/models/Warehouse';
import SalesOrder from '../domains/billing/models/SalesOrder';
import Shipment from '../domains/inventory/models/Shipment';
import SalesReturn from '../domains/inventory/models/SalesReturn';
import StockLedger from '../domains/inventory/models/StockLedger';
import { authorizeStandardReturn, receiveStandardReturn } from '../domains/inventory/services/StandardCustomerReturnService';

const uri = process.env.ERP_TEST_MONGO_URI;
test('standard customer returns reserve shipped quantities and receive QC exactly once', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_standard_returns_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    const item = await Item.create({ orgId, name: 'QA return item', sku: 'QA-RETURN', stock: 4, stockOnHand: 4 });
    const warehouse = await Warehouse.create({ orgId, name: 'QA storage', code: 'QA', bins: [{ binCode: 'QA-A', name: 'QA A', status: 'Active' }] });
    const order = await SalesOrder.create({ orgId, salesOrderNumber: 'SO-RETURN', customer: new mongoose.Types.ObjectId(),
      items: [{ item: item._id, quantity: 5, rate: 10, amount: 50 }], subTotal: 50, total: 50, status: 'Confirmed' });
    await Shipment.create({ orgId, shipmentNumber: 'SHP-RETURN', salesOrderId: order._id, status: 'Shipped', items: [{ item: item._id, quantity: 3 }] });
    await InventoryCostMovement.create({ orgId, itemId: item._id, sourceKey: 'qa-original-shipment', sourceId: 'qa-shipment', sourceType: 'Shipment',
      date: new Date('2026-01-01'), quantity: 3, valueMinor: 3000, currency: 'INR', method: 'FIFO', actorId: 'qa', salesOrderId: String(order._id) });
    const input = { salesOrderId: String(order._id), warehouseId: String(warehouse._id), items: [{ itemId: String(item._id), quantity: 2 }] };
    const results = await Promise.allSettled([authorizeStandardReturn(orgId, input), authorizeStandardReturn(orgId, input)]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    const approved = await SalesReturn.findOne({ orgId });
    assert.ok(approved);
    const actor = { userId: 'qa', name: 'QA', role: 'Warehouse operator' };
    await assert.rejects(receiveStandardReturn(orgId, String(approved._id), [{ itemId: String(item._id), condition: 'Restockable (Good)', bin: 'INVALID' }], actor), /active storage bin/);
    assert.equal((await Item.findById(item._id))?.stock, 4);
    assert.equal((await SalesReturn.findById(approved._id))?.receivedAt, undefined);
    const decisions = [{ itemId: String(item._id), condition: 'Restockable (Good)', bin: 'QA-A' }];
    await Promise.all([receiveStandardReturn(orgId, String(approved._id), decisions, actor), receiveStandardReturn(orgId, String(approved._id), decisions, actor)]);
    assert.equal((await Item.findById(item._id))?.stock, 6);
    assert.equal(await StockLedger.countDocuments({ orgId, referenceDocType: 'SALES_RETURN' }), 1);
    const held = await authorizeStandardReturn(orgId, { ...input, items: [{ itemId: String(item._id), quantity: 1 }] });
    await receiveStandardReturn(orgId, String(held._id), [{ itemId: String(item._id), condition: 'Damaged / Scrap' }], actor);
    assert.equal((await SalesReturn.findById(held._id))?.status, 'Received & Held');
    assert.equal((await Item.findById(item._id))?.stock, 6);
    await assert.rejects(authorizeStandardReturn(orgId, input), /exceeds dispatched quantity/);

    const batchItem = await Item.create({ orgId, name: 'QA batch return', sku: 'QA-BATCH-RETURN', trackingType: 'Batch', stock: 0,
      batches: [{ batchNo: 'LOT-QA', quantity: 0, warehouse: String(warehouse._id), bin: 'QA-A', status: 'Active',
        expiryDate: new Date(Date.now() + 30 * 86400_000).toISOString() }] });
    const batchOrder = await SalesOrder.create({ orgId, salesOrderNumber: 'SO-BATCH-RETURN', customer: order.customer,
      items: [{ item: batchItem._id, quantity: 2, rate: 10, amount: 20 }], subTotal: 20, total: 20, status: 'Confirmed' });
    await Shipment.create({ orgId, shipmentNumber: 'SHP-BATCH-RETURN', salesOrderId: batchOrder._id, status: 'Shipped',
      items: [{ item: batchItem._id, quantity: 2, batchNo: 'LOT-QA' }] });
    await InventoryCostMovement.create({ orgId, itemId: batchItem._id, sourceKey: 'qa-batch-shipment', sourceId: 'qa-batch-shipment', sourceType: 'Shipment',
      date: new Date('2026-01-01'), quantity: 2, valueMinor: 2000, currency: 'INR', method: 'FIFO', actorId: 'qa', salesOrderId: String(batchOrder._id), batchNumber: 'LOT-QA' });
    const batchInput = { salesOrderId: String(batchOrder._id), warehouseId: String(warehouse._id),
      items: [{ itemId: String(batchItem._id), quantity: 1, batchNo: 'LOT-QA' }] };
    await assert.rejects(authorizeStandardReturn(orgId, { ...batchInput, items: [{ ...batchInput.items[0], batchNo: 'OTHER' }] }), /exceeds dispatched/);
    const batchReturn = await authorizeStandardReturn(orgId, batchInput);
    await receiveStandardReturn(orgId, String(batchReturn._id), [{ itemId: String(batchItem._id), condition: 'Restockable (Good)', bin: 'QA-A' }], actor);
    assert.equal((await Item.findById(batchItem._id))?.batches?.[0].quantity, 1);
    assert.equal((await Item.findById(batchItem._id))?.stock, 1);
    const expiredReturn = await authorizeStandardReturn(orgId, batchInput);
    await Item.updateOne({ _id: batchItem._id }, { $set: { 'batches.0.expiryDate': '2000-01-01' } });
    await assert.rejects(receiveStandardReturn(orgId, String(expiredReturn._id), [{ itemId: String(batchItem._id),
      condition: 'Restockable (Good)', bin: 'QA-A' }], actor), /expiry/);
    assert.equal((await Item.findById(batchItem._id))?.stock, 1);
    await receiveStandardReturn(orgId, String(expiredReturn._id), [{ itemId: String(batchItem._id), condition: 'Damaged / Scrap' }], actor);
    assert.equal((await SalesReturn.findById(expiredReturn._id))?.status, 'Received & Held');
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
