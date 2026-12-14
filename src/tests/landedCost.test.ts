import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { createLandedCostDraft, applyLandedCostDraft, reverseLandedCost } from '../domains/inventory/services/LandedCostService';
import { recordInventoryCost, consumeInventoryCost, inventoryCostPosition } from '../domains/inventory/services/InventoryCostService';
import LandedCost from '../domains/inventory/models/LandedCost';
import InventoryCostLayer from '../domains/inventory/models/InventoryCostLayer';
import InventoryCostMovement from '../domains/inventory/models/InventoryCostMovement';
import InventoryCostRecognition from '../domains/inventory/models/InventoryCostRecognition';
import Item from '../domains/inventory/models/Item';
import Bill from '../domains/inventory/models/Bill';
import Vendor from '../domains/inventory/models/Vendor';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import { LedgerService } from '../domains/books/services/ledgerService';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import { recognizeShipmentCost } from '../domains/inventory/services/ShipmentCostRecognition';

const uri = process.env.ERP_TEST_MONGO_URI;
test('landed charges adjust existing cost value, split consumed cost and reverse without adding stock quantity', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_landed_cost_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'USD' });
    await Promise.all([LandedCost.init(), InventoryCostLayer.init(), InventoryCostMovement.init()]);
    const item = await Item.create({ orgId, name: 'QA imported component', stock: 10, purchaseRate: 10 });
    const vendor = await Vendor.create({ orgId, displayName: 'QA carrier' });
    const [expense, payable] = await ChartOfAccount.create([
      { orgId, accountName: 'Freight clearing', accountType: 'Expense' }, { orgId, accountName: 'QA AP', accountType: 'Accounts Payable' }
    ]);
    const bill = await Bill.create({ orgId, vendorId: vendor._id, billNumber: 'QA-FREIGHT', billDate: new Date('2026-12-03T10:00:00Z'), currency: 'USD',
      status: 'Open', accountsPayable: String(payable._id), subTotal: 20, totalAmount: 20, balanceDue: 20,
      lineItems: [{ account: String(expense._id), quantity: 1, rate: 20, amount: 20 }] });
    await LedgerService.postTransaction(orgId, String(bill._id), 'Bill', bill.billDate, [
      { accountId: String(expense._id), debit: 20 }, { accountId: String(payable._id), credit: 20 }
    ]);
    const layer = await mongoose.connection.transaction(session => recordInventoryCost(orgId, String(item._id), {
      key: 'qa-receipt', type: 'Receipt', id: 'qa-receipt', date: new Date('2026-12-01'), actorId: 'qa'
    }, { quantity: 10, valueMinor: 10000 }, session));
    await mongoose.connection.transaction(session => consumeInventoryCost(orgId, String(item._id), {
      key: 'qa-shipment', type: 'Shipment', id: 'qa-shipment', date: new Date('2026-12-02'), actorId: 'qa'
    }, { quantity: 4, physicalStockBefore: 10 }, session));
    const issue = await InventoryCostMovement.findOne({ orgId, sourceKey: 'qa-shipment' });
    await InventoryCostRecognition.create({ orgId, invoiceId: 'qa-issued-invoice', shipmentId: 'qa-shipment', currency: 'USD', valueMinor: 4000,
      allocations: [{ movementId: issue!._id, itemId: item._id, quantity: 4, valueMinor: 4000 }] });
    const input = { requestId: 'qa-landed', billId: String(bill._id), clearingAccountId: String(expense._id), date: '2026-12-03',
      allocationBasis: 'Quantity', charges: [{ chargeType: 'Freight', amount: 20, notes: 'Actual source charge' }], items: [{ costLayerId: String(layer._id) }] };
    const draft = await createLandedCostDraft(orgId, 'qa', input), id = String(draft._id);
    assert.equal(String((await createLandedCostDraft(orgId, 'qa', input))._id), id);
    await assert.rejects(createLandedCostDraft(orgId, 'qa', { ...input, charges: [{ chargeType: 'Freight', amount: 19 }] }), /different landed-cost draft/);
    const applied = await Promise.all([applyLandedCostDraft(orgId, id, 'qa'), applyLandedCostDraft(orgId, id, 'qa')]);
    assert.equal(String(applied[0].postingId), String(applied[1].postingId));
    const position = await inventoryCostPosition(orgId, String(item._id));
    assert.equal(position.quantity, 6); assert.equal(position.valueMinor, 7200);
    assert.equal(position.layers.length, 1); assert.equal((await Item.findById(item._id))?.purchaseRate, 10);
    const posting = await LedgerEntry.findById(applied[0].postingId);
    assert.ok(posting); assert.equal(posting.lines.reduce((sum, line) => sum + line.debit, 0), 20);
    const cogs = await ChartOfAccount.findOne({ orgId, systemAccountType: 'Cost of Goods Sold' });
    assert.equal(posting.lines.find(line => String(line.accountId) === String(cogs?._id))?.debit, 8);
    await assert.rejects(createLandedCostDraft(orgId, 'qa', { ...input, requestId: 'qa-overallocation' }), /exceed the unallocated/);
    await assert.rejects(applyLandedCostDraft(String(new mongoose.Types.ObjectId()), id, 'qa'), /not found/);
    await reverseLandedCost(orgId, id, 'qa', 'QA allocation correction', new Date('2026-12-04'));
    assert.equal((await inventoryCostPosition(orgId, String(item._id))).valueMinor, 6000);
    assert.equal((await inventoryCostPosition(orgId, String(item._id))).quantity, 6);
    assert.equal((await reverseLandedCost(orgId, id, 'qa', 'Repeat request', new Date('2026-12-04'))).status, 'Cancelled');
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: id + '_VOID' }), 1);
    const second = await createLandedCostDraft(orgId, 'qa', { ...input, requestId: 'qa-second' });
    await applyLandedCostDraft(orgId, String(second._id), 'qa');
    await mongoose.connection.transaction(session => consumeInventoryCost(orgId, String(item._id), {
      key: 'later-shipment', type: 'Shipment', id: 'later-shipment', date: new Date('2026-12-05'), actorId: 'qa'
    }, { quantity: 1, physicalStockBefore: 6 }, session));
    await assert.rejects(reverseLandedCost(orgId, String(second._id), 'qa', 'QA correction', new Date('2026-12-06')), /Later cost activity/);
    assert.equal((await LandedCost.findById(second._id))?.status, 'Applied');
    const deferredItem = await Item.create({ orgId, name: 'QA shipped but unbilled stock', stock: 5 });
    const deferredLayer = await mongoose.connection.transaction(session => recordInventoryCost(orgId, String(deferredItem._id), {
      key: 'deferred-receipt', type: 'Receipt', id: 'deferred-receipt', date: new Date('2026-12-01'), actorId: 'qa'
    }, { quantity: 5, valueMinor: 5000 }, session));
    await mongoose.connection.transaction(session => consumeInventoryCost(orgId, String(deferredItem._id), {
      key: 'deferred-shipment', type: 'Shipment', id: 'deferred-shipment', date: new Date('2026-12-02'), actorId: 'qa'
    }, { quantity: 2, physicalStockBefore: 5 }, session));
    const deferredBill = await Bill.create({ orgId, vendorId: vendor._id, billNumber: 'QA-DEFERRED-FREIGHT', billDate: new Date('2026-12-01'), currency: 'USD',
      status: 'Open', accountsPayable: String(payable._id), subTotal: 10, totalAmount: 10, balanceDue: 10 });
    await LedgerService.postTransaction(orgId, String(deferredBill._id), 'Bill', deferredBill.billDate, [
      { accountId: String(expense._id), debit: 10 }, { accountId: String(payable._id), credit: 10 }
    ]);
    const deferredDraft = await createLandedCostDraft(orgId, 'qa', { ...input, requestId: 'qa-deferred-cost', billId: String(deferredBill._id),
      charges: [{ chargeType: 'Freight', amount: 10 }], items: [{ costLayerId: String(deferredLayer._id) }] });
    const deferredApplied = await applyLandedCostDraft(orgId, String(deferredDraft._id), 'qa');
    const deferredPosting = await LedgerEntry.findById(deferredApplied.postingId);
    assert.equal(deferredPosting?.lines.some(line => String(line.accountId) === String(cogs?._id)), false);
    assert.equal((await inventoryCostPosition(orgId, String(deferredItem._id))).valueMinor, 3600);
    const recognition = await mongoose.connection.transaction(session => recognizeShipmentCost(orgId, 'qa-deferred-invoice', 'deferred-shipment', [
      { item: deferredItem._id, quantity: 2 }
    ], session));
    assert.equal(recognition.valueMinor, 2400);
    await assert.rejects(reverseLandedCost(orgId, String(deferredDraft._id), 'qa', 'Reverse source costs', new Date('2026-12-06')), /Void subsequent shipment/);
  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
