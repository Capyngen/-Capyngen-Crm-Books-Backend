import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { planInventoryCost } from '../domains/inventory/services/CostLayerPlan';
import { consumeInventoryCost, inventoryCostPosition, recordInventoryCost } from '../domains/inventory/services/InventoryCostService';
import Item from '../domains/inventory/models/Item';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import InventoryCostLayer from '../domains/inventory/models/InventoryCostLayer';
import InventoryCostMovement from '../domains/inventory/models/InventoryCostMovement';
import { receiptCostSnapshots } from '../domains/inventory/services/ReceiptCostSnapshot';

test('inventory costing conserves cents across partial FIFO, batch and moving-average issues', () => {
  const layers = [
    { id: 'one', date: new Date('2026-01-01'), quantity: 3, remainingQty: 3, remainingValueMinor: 100, batchNumber: 'A', expiryDate: new Date('2027-06-01') },
    { id: 'two', date: new Date('2026-02-01'), quantity: 2, remainingQty: 2, remainingValueMinor: 200, batchNumber: 'B', expiryDate: new Date('2027-01-01') }
  ];
  const first = planInventoryCost(layers, 1, 'FIFO'); assert.equal(first.issueValueMinor, 33);
  const second = planInventoryCost(first.positions, 1, 'FIFO'); assert.equal(second.issueValueMinor, 34);
  const third = planInventoryCost(second.positions, 3, 'FIFO'); assert.equal(third.issueValueMinor, 233);
  assert.equal(third.remainingValueMinor, 0); assert.equal(third.remainingQty, 0);
  const average = planInventoryCost(layers, 2, 'WAC');
  assert.equal(average.issueValueMinor, 120); assert.equal(average.remainingValueMinor, 180);
  assert.equal(planInventoryCost(average.positions, 3, 'WAC').issueValueMinor, 180);
  assert.equal(planInventoryCost(layers, 1, 'FEFO').allocations[0].layerId, 'two');
  assert.equal(planInventoryCost(layers, 1, 'FIFO', 'B').issueValueMinor, 100);
  assert.throws(() => planInventoryCost(layers, 3, 'FIFO', 'B'), /selected batch/);
  assert.throws(() => planInventoryCost([], 1, 'FIFO'), /missing cost layers/);
  assert.throws(() => planInventoryCost(layers, -1, 'FIFO'), /positive quantity/);
  assert.throws(() => planInventoryCost([{ ...layers[0], remainingValueMinor: -1 }], 1, 'FIFO'), /invalid inventory/);
});

test('receipt cost snapshots allocate actual PO discounts and explicit exchange rates without assuming currency or tax rates', () => {
  const first = String(new mongoose.Types.ObjectId()), second = String(new mongoose.Types.ObjectId());
  const itemOne = String(new mongoose.Types.ObjectId()), itemTwo = String(new mongoose.Types.ObjectId());
  const po: any = { subTotal: 300, discountType: 'percent', discount: 10,
    lineItems: [{ _id: first, itemId: itemOne, quantity: 2, rate: 50, amount: 100 }, { _id: second, itemId: itemTwo, quantity: 1, rate: 200, amount: 200 }] };
  const rows: any[] = [{ purchaseOrderLineId: first, itemId: itemOne, unitPrice: 50, accepted: 1 }, { purchaseOrderLineId: second, itemId: itemTwo, unitPrice: 200, accepted: 1 }];
  const snapshot = receiptCostSnapshots(po, rows, 'EUR', 1.2);
  assert.equal(snapshot[0].costBaseMinor, 5400); assert.equal(snapshot[1].costBaseMinor, 21600);
  assert.equal(snapshot[0].costCurrency, 'EUR'); assert.equal(snapshot[0].costExchangeRate, 1.2);
  assert.throws(() => receiptCostSnapshots({ ...po, subTotal: 999 }, rows, 'EUR', 1.2), /subtotal/);
  assert.throws(() => receiptCostSnapshots(po, rows, 'EUR', 0), /exchange rate/);
  assert.throws(() => receiptCostSnapshots(po, [{ ...rows[0], unitPrice: 55 }], 'EUR', 1.2), /price snapshot/);
});

const uri = process.env.ERP_TEST_MONGO_URI;
test('source-backed inventory costs isolate tenants, serialize issue retries and roll back stock-cost shortages', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_inventory_cost_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'USD' });
    await Promise.all([InventoryCostLayer.init(), InventoryCostMovement.init()]);
    const item = await Item.create({ orgId, name: 'QA costed stock', stock: 5, valuationMethod: 'FIFO' });
    const id = String(item._id), source = (key: string) => ({ key, id: key, type: 'QA receipt', date: new Date('2026-01-01'), actorId: 'qa' });
    const receipt = () => mongoose.connection.transaction(session => recordInventoryCost(orgId, id, source('receipt-one'), { quantity: 3, valueMinor: 100 }, session));
    const received = await Promise.all([receipt(), receipt()]); assert.equal(String(received[0]._id), String(received[1]._id));
    await mongoose.connection.transaction(session => recordInventoryCost(orgId, id, source('receipt-two'), { quantity: 2, valueMinor: 200 }, session));
    await assert.rejects(mongoose.connection.transaction(session => recordInventoryCost(orgId, id, source('receipt-one'), { quantity: 3, valueMinor: 999 }, session)), /different cost snapshot/);
    await assert.rejects(mongoose.connection.transaction(session => recordInventoryCost(String(new mongoose.Types.ObjectId()), id, source('foreign'), { quantity: 1, valueMinor: 1 }, session)), /not found in this workspace/);
    const issue = () => mongoose.connection.transaction(session => consumeInventoryCost(orgId, id,
      { ...source('shipment-one'), type: 'Shipment', date: new Date('2026-02-01') }, { quantity: 4, physicalStockBefore: 5 }, session));
    const issued = await Promise.all([issue(), issue()]); assert.equal(String(issued[0]._id), String(issued[1]._id));
    assert.equal(issued[0].valueMinor, 200); assert.equal((await inventoryCostPosition(orgId, id)).valueMinor, 100);
    await assert.rejects(mongoose.connection.transaction(session => consumeInventoryCost(orgId, id, source('missing'), { quantity: 1, physicalStockBefore: 2 }, session)), /physical stock/);
    assert.equal((await inventoryCostPosition(orgId, id)).quantity, 1);
    await assert.rejects(mongoose.connection.transaction(async session => {
      await consumeInventoryCost(orgId, id, { ...source('rollback'), date: new Date('2026-02-02') }, { quantity: 1, physicalStockBefore: 1 }, session);
      throw new Error('QA source failed');
    }), /source failed/);
    assert.equal((await inventoryCostPosition(orgId, id)).valueMinor, 100);
    assert.equal(await InventoryCostMovement.countDocuments({ orgId }), 1);
  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
