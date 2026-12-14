import InventoryCostMovement from '../domains/inventory/models/InventoryCostMovement';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import Customer from '../domains/billing/models/Customer';
import Invoice from '../domains/billing/models/Invoice';
import SalesOrder from '../domains/billing/models/SalesOrder';
import { getShipmentInvoicePreview, issueShipmentInvoice, voidShipmentInvoice } from '../domains/billing/services/ShipmentInvoiceService';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import SalesReturn from '../domains/inventory/models/SalesReturn';
import Shipment from '../domains/inventory/models/Shipment';
import Item from '../domains/inventory/models/Item';
import { ApprovalWorkflowService } from '../core/services/ApprovalWorkflowService';
import ApprovalRequest from '../core/models/ApprovalRequest';
import { Role } from '../domains/core/models/Role';
import { calculateSalesOrderAmounts } from '../domains/billing/services/SalesOrderAmounts';

const mongoUri = process.env.ERP_TEST_MONGO_URI;

test('sales order line amounts reconcile discount rounding and different tax rates', () => {
  const calculated = calculateSalesOrderAmounts({ items: [
    { quantity: 2, rate: 100, amount: 999, taxRate: 10 },
    { quantity: 4, rate: 50, amount: 999, taxRate: 20 }
  ], discountType: 'percent', discountValue: 10 });
  assert.equal(calculated.subTotal, 400);
  assert.equal(calculated.discount, 40);
  assert.equal(calculated.taxTotal, 54);
  assert.equal(calculated.total, 414);
  assert.deepEqual(calculated.items.map(line => [line.amount, line.discountAmount, line.taxAmount]), [[200, 20, 18], [200, 20, 36]]);
  assert.throws(() => calculateSalesOrderAmounts({ items: [{ quantity: -1, rate: 1, amount: 0, taxRate: 0 }] }), /positive quantity/);
  assert.throws(() => calculateSalesOrderAmounts({ items: [{ quantity: 1, rate: 1, amount: 1 }], discountValue: 0 }), /tax between/);
  assert.throws(() => calculateSalesOrderAmounts({ items: [{ quantity: 1, rate: 1, amount: 1, taxRate: 18 }], discountValue: 2 }), /discount must fit/);
});

test('shipment invoicing reconciles partial dispatches, returns, concurrent issue and void', { skip: !mongoUri }, async () => {
  assert.match(mongoUri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_shipment_invoice_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([Customer.init(), Invoice.init(), SalesOrder.init(), Shipment.init(), SalesReturn.init(), LedgerEntry.init()]);
    const customer = await Customer.create({ orgId, companyId: orgId, name: 'Shipment QA', displayName: 'Shipment QA', type: 'individual' });
    const item = new mongoose.Types.ObjectId();
    const order = await SalesOrder.create({ orgId, customer: customer._id, salesOrderNumber: 'SO-1', status: 'Confirmed',
      items: [{ item, quantity: 10, rate: 100, amount: 1000 }], subTotal: 1000, discount: 100, taxTotal: 162, total: 1062 });
    const [first, second, draft] = await Shipment.create([
      { orgId, shipmentNumber: 'SHP-1', salesOrderId: order._id, customerId: customer._id, status: 'Shipped', items: [{ item, quantity: 4 }] },
      { orgId, shipmentNumber: 'SHP-2', salesOrderId: order._id, customerId: customer._id, status: 'Delivered', items: [{ item, quantity: 6 }] },
      { orgId, shipmentNumber: 'SHP-3', salesOrderId: order._id, customerId: customer._id, status: 'Draft', items: [{ item, quantity: 3 }] }
    ]);
    const seedShipmentCosts = async (shipments: any[]) => {
      for (const shipment of shipments) for (const [index, line] of shipment.items.entries()) {
        await InventoryCostMovement.create({ orgId, itemId: line.item, sourceKey: 'qa-' + shipment._id + ':' + index,
          sourceId: String(shipment._id), sourceType: 'Shipment', date: new Date('2026-01-01'), quantity: line.quantity,
          valueMinor: line.quantity * 1000, currency: 'INR', method: 'FIFO', actorId: 'qa', salesOrderId: String(shipment.salesOrderId) });
      }
    };
    await seedShipmentCosts([first, second]);
    const firstId = String(first._id);
    const secondId = String(second._id);
    await assert.rejects(getShipmentInvoicePreview(String(new mongoose.Types.ObjectId()), firstId), /not found/);
    await assert.rejects(getShipmentInvoicePreview(orgId, String(draft._id)), /Only a dispatched shipment/);
    await SalesReturn.create({ orgId, rmaNumber: 'RMA-1', salesOrderId: String(order._id), status: 'Received & Restocked',
      items: [{ itemId: item, name: 'QA Item', quantity: 2 }] });
    const preview = await getShipmentInvoicePreview(orgId, firstId);
    assert.equal(preview.items[0].quantity, 4);
    assert.equal(preview.total, 424.8);
    await assert.rejects(issueShipmentInvoice(orgId, firstId, 'qa', async () => { throw new Error('Preview superseded'); }), /superseded/);
    assert.equal(await Invoice.countDocuments({ orgId }), 0);
    const issue = (shipmentId: string) => issueShipmentInvoice(orgId, shipmentId, 'qa', async () => {});
    const concurrent = await Promise.all([issue(firstId), issue(firstId)]);
    const firstInvoice = concurrent[0].invoice;
    assert.equal(String(firstInvoice._id), String(concurrent[1].invoice._id));
    assert.equal(concurrent.filter(result => result.created).length, 1);
    assert.equal((await getShipmentInvoicePreview(orgId, secondId)).items[0].quantity, 4);
    const { invoice: secondInvoice } = await issue(secondId);
    await SalesReturn.create({ orgId, rmaNumber: 'RMA-2', salesOrderId: order._id, status: 'Received & Held',
      items: [{ itemId: item, name: 'QA Item', quantity: 1 }] });
    const firstEntry = await LedgerEntry.findOne({ orgId, transactionId: String(firstInvoice._id) });
    assert.ok(firstEntry);
    assert.equal(firstEntry.lines.reduce((sum, line) => sum + Math.round(line.debit * 100 - line.credit * 100), 0), 0);
    const voided = await Promise.all([voidShipmentInvoice(orgId, String(firstInvoice._id)), voidShipmentInvoice(orgId, String(firstInvoice._id))]);
    assert.ok(voided.every(invoice => invoice.status === 'Void' && invoice.postingStatus === 'Reversed' && invoice.balanceDue === 0));
    assert.equal(await LedgerEntry.countDocuments({ orgId, reversalOfId: firstEntry._id }), 1);
    assert.equal((await getShipmentInvoicePreview(orgId, firstId)).items[0].quantity, 3);
    await Invoice.updateOne({ _id: secondInvoice._id }, { $set: { balanceDue: 100, status: 'PartiallyPaid' } });
    await assert.rejects(voidShipmentInvoice(orgId, String(secondInvoice._id)), /Reverse payments and credits/);
    assert.equal(await Invoice.countDocuments({ orgId, status: { $ne: 'Void' } }), 1);

    const roundingOrder = await SalesOrder.create({ orgId, customer: customer._id, salesOrderNumber: 'SO-ROUNDING', status: 'Confirmed',
      items: [{ item, quantity: 3, rate: 0.00333, amount: 0.01 }], subTotal: 0.01, total: 0.01 });
    const roundingShipments = await Shipment.create([1, 2, 3].map(sequence => ({ orgId, shipmentNumber: `SHP-ROUNDING-${sequence}`,
      salesOrderId: roundingOrder._id, status: 'Shipped', items: [{ item, quantity: 1 }] })));
    await seedShipmentCosts(roundingShipments);
    const roundedFirst = await issue(String(roundingShipments[0]._id));
    const roundedSecond = await issue(String(roundingShipments[1]._id));
    assert.equal(roundedFirst.invoice.total, 0);
    assert.equal(roundedSecond.invoice.total, 0.01);
    await voidShipmentInvoice(orgId, String(roundedFirst.invoice._id));
    const roundedThird = await issue(String(roundingShipments[2]._id));
    const roundedReissued = await issue(String(roundingShipments[0]._id));
    assert.equal(roundedSecond.invoice.total + roundedThird.invoice.total + roundedReissued.invoice.total, 0.01);

    const clerk = { _id: String(new mongoose.Types.ObjectId()), name: 'QA Clerk', role: 'Staff' };
    const manager = { _id: String(new mongoose.Types.ObjectId()), name: 'QA Manager', role: 'Manager' };
    const managerRole = await Role.create({ orgId, name: 'QA Billing Manager' });
    const clerkRole = await Role.create({ orgId, name: 'QA Billing Clerk', parentRoleId: managerRole._id });
    await ApprovalWorkflowService.setModuleRule(orgId, 'invoices', { isActive: true, approverRoles: [String(managerRole._id)] });
    const physicalItem = await Item.create({ orgId, companyId: orgId, name: 'QA dispatched item', sku: 'QA-SHIP-APPROVAL', stock: 9, stockOnHand: 9 });
    const approvalOrder = await SalesOrder.create({ orgId, customer: customer._id, salesOrderNumber: 'SO-APPROVAL', status: 'Confirmed',
      items: [{ item: physicalItem._id, quantity: 4, rate: 50, amount: 200 }], subTotal: 200, total: 200 });
    const approvalShipment = await Shipment.create({ orgId, shipmentNumber: 'SHP-APPROVAL', salesOrderId: approvalOrder._id,
      status: 'Shipped', items: [{ item: physicalItem._id, quantity: 4 }] });
    await seedShipmentCosts([approvalShipment]);
    const submit = () => issueShipmentInvoice(orgId, String(approvalShipment._id), clerk._id, async () => ({
      requiresApproval: true, creatorRoleId: String(clerkRole._id), requestedByName: clerk.name
    }));
    const submitted = await Promise.all([submit(), submit()]);
    const pendingId = String(submitted[0].invoice._id);
    assert.equal(String(submitted[1].invoice._id), pendingId);
    assert.equal(submitted[0].invoice.status, 'Pending Approval');
    assert.equal(submitted[0].invoice.postingStatus, 'Draft');
    assert.equal(await ApprovalRequest.countDocuments({ orgId, entityId: pendingId, status: 'Pending' }), 1);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: pendingId }), 0);
    await assert.rejects(voidShipmentInvoice(orgId, pendingId), /Reject the pending approval/);
    await assert.rejects(ApprovalWorkflowService.submitForApproval({ orgId, module: 'invoices', documentId: pendingId,
      requestedBy: clerk._id }), /Submit the invoice from its shipment/);
    const review = (documentId: string) => ({ orgId, module: 'invoices', documentId, approverUser: manager, approverRole: managerRole });
    await assert.rejects(ApprovalWorkflowService.approveTransaction({ ...review(pendingId), approverRole: clerkRole }), /permission/);
    await assert.rejects(ApprovalWorkflowService.approveTransaction({ ...review(pendingId), approverUser: clerk }), /different authorized user/);
    await Promise.all([ApprovalWorkflowService.approveTransaction(review(pendingId)), ApprovalWorkflowService.approveTransaction(review(pendingId))]);
    assert.equal((await Invoice.findById(pendingId))?.postingStatus, 'Posted');
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: pendingId }), 1);
    assert.equal((await Item.findById(physicalItem._id))?.stock, 9);

    const secondItem = new mongoose.Types.ObjectId();
    const financials = calculateSalesOrderAmounts({ items: [
      { item, quantity: 2, rate: 100, amount: 200, taxRate: 10 },
      { item: secondItem, quantity: 4, rate: 50, amount: 200, taxRate: 20 }
    ], discountType: 'percent', discountValue: 10 });
    const mixedOrder = await SalesOrder.create({ orgId, customer: customer._id, salesOrderNumber: 'SO-MIXED', status: 'Confirmed', ...financials });
    const mixedShipments = await Shipment.create([
      { orgId, shipmentNumber: 'SHP-MIXED-1', salesOrderId: mixedOrder._id, status: 'Shipped', items: [{ item, quantity: 1 }, { item: secondItem, quantity: 1 }] },
      { orgId, shipmentNumber: 'SHP-MIXED-2', salesOrderId: mixedOrder._id, status: 'Shipped', items: [{ item, quantity: 1 }, { item: secondItem, quantity: 3 }] }
    ]);
    await seedShipmentCosts(mixedShipments);
    const mixedFirst = await issue(String(mixedShipments[0]._id));
    const mixedSecond = await issue(String(mixedShipments[1]._id));
    assert.equal(mixedFirst.invoice.total, 153);
    assert.equal(mixedSecond.invoice.total, 261);
    assert.equal(mixedFirst.invoice.total + mixedSecond.invoice.total, financials.total);
    assert.deepEqual(mixedFirst.invoice.items.map(line => [line.discountAmount, line.taxAmount]), [[10, 9], [5, 9]]);
    await voidShipmentInvoice(orgId, String(mixedFirst.invoice._id));
    assert.equal((await issue(String(mixedShipments[0]._id))).invoice.total, 153);
    await voidShipmentInvoice(orgId, pendingId);
    const revision = await submit();
    const revisionId = String(revision.invoice._id);
    await SalesReturn.create({ orgId, rmaNumber: 'RMA-APPROVAL', salesOrderId: approvalOrder._id,
      status: 'Received & Held', items: [{ itemId: physicalItem._id, name: physicalItem.name, quantity: 1 }] });
    await assert.rejects(ApprovalWorkflowService.approveTransaction(review(revisionId)), /quantities or order values changed/);
    assert.equal((await ApprovalRequest.findOne({ orgId, entityId: revisionId }))?.status, 'Pending');
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: revisionId }), 0);
    await ApprovalWorkflowService.rejectTransaction({ ...review(revisionId), reason: 'Reconcile returned quantity' });
    assert.equal((await Invoice.findById(revisionId))?.status, 'Void');
    assert.equal((await getShipmentInvoicePreview(orgId, String(approvalShipment._id))).items[0].quantity, 3);
    const corrected = await submit();
    await ApprovalWorkflowService.approveTransaction(review(String(corrected.invoice._id)));
    assert.equal((await Invoice.findById(corrected.invoice._id))?.total, 150);
    assert.equal((await Item.findById(physicalItem._id))?.stock, 9);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
