import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import Item from '../domains/inventory/models/Item';
import Shipment from '../domains/inventory/models/Shipment';
import StockLedger from '../domains/inventory/models/StockLedger';
import { saveStandardShipment } from '../domains/inventory/services/StandardShipmentService';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import { recordInventoryCost } from '../domains/inventory/services/InventoryCostService';

const uri = process.env.ERP_TEST_MONGO_URI;
test('standard dispatch posts stock once and rolls back all lines on failure', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_standard_dispatch_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([Item.init(), Shipment.init(), StockLedger.init()]);
    const [first, second] = await Item.create([
      { orgId, name: 'QA stock one', sku: 'STD-1', stock: 10, stockOnHand: 10 },
      { orgId, name: 'QA stock two', sku: 'STD-2', stock: 1, stockOnHand: 1 }
    ]);
    const actor = { userId: 'qa', name: 'QA Operator', role: 'Admin' };
    for (const item of [first, second]) await mongoose.connection.transaction(session => recordInventoryCost(orgId, String(item._id), {
      key: 'qa-opening', type: 'QA reconciled opening', id: String(item._id), date: new Date('2026-01-01'), actorId: 'qa'
    }, { quantity: item.stock, valueMinor: item.stock * 1000 }, session));
    const draft = await saveStandardShipment(orgId, undefined, { items: [{ item: first._id, quantity: 3 }] }, actor);
    assert.equal(draft.status, 'Draft');
    assert.equal((await Item.findById(first._id))?.stock, 10);
    assert.equal(await StockLedger.countDocuments({ orgId }), 0);
    const dispatched = await Promise.all([
      saveStandardShipment(orgId, String(draft._id), { status: 'Shipped' }, actor),
      saveStandardShipment(orgId, String(draft._id), { status: 'Shipped' }, actor)
    ]);
    assert.ok(dispatched.every(record => record.status === 'Shipped'));
    assert.equal((await Item.findById(first._id))?.stock, 7);
    assert.equal(await StockLedger.countDocuments({ orgId }), 1);
    await assert.rejects(saveStandardShipment(orgId, String(draft._id), { items: [{ item: first._id, quantity: 1 }] }, actor), /after dispatch/);
    await assert.rejects(saveStandardShipment(orgId, undefined, { status: 'Shipped', items: [
      { item: first._id, quantity: 2 }, { item: second._id, quantity: 2 }
    ] }, actor), /Insufficient stock/);
    assert.equal((await Item.findById(first._id))?.stock, 7);
    assert.equal(await Shipment.countDocuments({ orgId }), 1);
    assert.equal(await StockLedger.countDocuments({ orgId }), 1);
    const reserved = await Item.create({ orgId, name: 'QA reserved stock', sku: 'STD-RESERVED', stock: 10, stockOnHand: 10,
      warehouseStock: [{ warehouse: String(new mongoose.Types.ObjectId()), bin: 'A', stockOnHand: 10, committedStock: 8, availableStock: 2 }] });
    await mongoose.connection.transaction(session => recordInventoryCost(orgId, String(reserved._id), {
      key: 'qa-opening', type: 'QA reconciled opening', id: String(reserved._id), date: new Date('2026-01-01'), actorId: 'qa'
    }, { quantity: 10, valueMinor: 10000 }, session));
    await assert.rejects(saveStandardShipment(orgId, undefined, { status: 'Shipped', items: [{ item: reserved._id, quantity: 3 }] }, actor), /enough quantity/);
    assert.equal((await Item.findById(reserved._id))?.warehouseStock[0].committedStock, 8);
    await saveStandardShipment(orgId, undefined, { status: 'Shipped', items: [{ item: reserved._id, quantity: 2 }] }, actor);
    const remainingReserved = await Item.findById(reserved._id);
    assert.equal(remainingReserved?.warehouseStock[0].committedStock, 8);
    assert.equal(remainingReserved?.warehouseStock[0].availableStock, 0);
    assert.equal(remainingReserved?.stock, 8);
    await assert.rejects(saveStandardShipment(String(new mongoose.Types.ObjectId()), undefined,
      { items: [{ item: first._id, quantity: 1 }] }, actor), /belonging to this workspace/);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
