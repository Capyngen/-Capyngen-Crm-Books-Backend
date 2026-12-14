import vendorCreditRoutes from '../domains/books/routes/vendorCreditRoutes';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { superadminAnswers } from './support/superadmin';
import express from 'express';
import mongoose from 'mongoose';
import { ApprovalWorkflowService } from '../core/services/ApprovalWorkflowService';
import Bill from '../domains/inventory/models/Bill';
import Item from '../domains/inventory/models/Item';
import Vendor from '../domains/inventory/models/Vendor';
import PurchaseOrder from '../domains/inventory/models/PurchaseOrder';
import VendorCredit from '../domains/inventory/models/VendorCredit';
import { allocateVendorCredit, createVendorCredit, getCreditBillOptions, getVendorCreditById, reverseVendorCredit } from '../domains/inventory/controllers/vendorCreditController';
import { inspectPurchaseReceipt, confirmPurchaseReceiptPrint, receivePurchaseOrder } from '../domains/inventory/services/PurchaseReceivingService';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import TransactionLock from '../domains/books/models/TransactionLock';
import { createMatchedVendorBill } from '../domains/books/services/PurchaseBillMatchingService';
import { AdvancedReportsService } from '../domains/books/services/advancedReportsService';
import { matchedBillReversalBlocker } from '../domains/books/services/MatchedBillSettlement';

const mongoUri = process.env.ERP_TEST_MONGO_URI;

test('financial vendor credit applies, unapplies and reverses without duplicate accounting', { skip: !mongoUri }, async () => {
  assert.match(mongoUri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//, 'Use an isolated local MongoDB replica set');
  const orgId = new mongoose.Types.ObjectId().toString();
  const admin = { _id: new mongoose.Types.ObjectId().toString(), role: 'Admin' };
  const clerk = { _id: new mongoose.Types.ObjectId().toString(), role: 'Employee' };
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_vendor_credit_' + orgId });
  const app = express();
  app.use(express.json(), (req, _res, next) => {
    (req as any).org = { _id: req.get('x-test-org') || orgId };
    (req as any).tenant = { entitled: true, products: ['accounts', 'billing', 'inventory'], company: { id: orgId, subdomain: 'qa-credits' }, subscription: { locked: false } };
    (req as any).user = req.get('x-test-role') === 'clerk' ? clerk : admin;
    next();
  });
  for (const product of ['books', 'billing', 'inventory']) app.use('/api/v1/' + product + '/purchases/vendor-credits', vendorCreditRoutes);
  app.post('/credits', createVendorCredit);
  app.get('/credits/:id', getVendorCreditById);
  app.get('/credits/:id/allocations', getCreditBillOptions);
  app.post('/credits/:id/allocations', allocateVendorCredit);
  app.post('/credits/:id/reverse', reverseVendorCredit);
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) =>
    res.status(error.statusCode || 500).json({ message: error.message }));
  const server = await new Promise<ReturnType<typeof app.listen>>(resolve => {
    const running = app.listen(0, '127.0.0.1', () => resolve(running));
  });
  const { port } = server.address() as { port: number };
  const call = async (method: string, path: string, body?: object, role = 'admin', org = orgId) => {
    const response = await fetch('http://127.0.0.1:' + port + path, {
      method, headers: { 'content-type': 'application/json', 'x-test-role': role, 'x-test-org': org },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  };

  try {
    superadminAnswers(orgId, ['accounts-purchases-vendor-credits']);
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([Bill.init(), VendorCredit.init(), LedgerEntry.init(), ChartOfAccount.init()]);
    await mongoose.connection.db!.createCollection('purchasereceives');
    const item = await Item.create({ orgId, name: 'Test part', stock: 0 });
    const vendor = await Vendor.create({ orgId, displayName: 'Test supplier' });
    const allowance = await ChartOfAccount.create({ orgId, accountName: 'Supplier allowances', accountType: 'Expense', status: 'Active' });
    const po = await PurchaseOrder.create({
      orgId, vendorId: vendor._id, poNumber: 'VC-PO', status: 'Issued', orderDate: new Date(),
      lineItems: [{ itemId: item._id, account: 'Inventory Asset', quantity: 20, rate: 10, amount: 200 }],
      subTotal: 200, totalAmount: 200
    });
    const purchaseOrderId = String(po._id);
    const receipt = await receivePurchaseOrder(orgId, {
      purchaseOrderId, items: [{ purchaseOrderLineId: String(po.lineItems[0]._id), received: 20 }]
    }, admin._id);
    await confirmPurchaseReceiptPrint(orgId, String(receipt._id), admin._id);
    const receiptLineId = receipt.items[0].lineId;
    await inspectPurchaseReceipt(orgId, String(receipt._id), [{ receiptLineId, accepted: 20, rejected: 0 }], admin._id, true);

    const newBill = (vendorInvoiceNumber: string) => createMatchedVendorBill(orgId, purchaseOrderId, {
      vendorInvoiceNumber, billDate: new Date().toISOString().slice(0, 10), taxTotal: 0, invoiceTotal: 100,
      items: [{ receiptLineId, quantity: 10, unitPrice: 10 }]
    }, admin._id, async () => false);
    const first = await newBill('VC-BILL-1');
    const second = await newBill('VC-BILL-2');
    const makeCredit = (number: string, amount: number, role = 'admin') => call('POST', '/credits', {
      vendorId: String(vendor._id), billId: String(first._id), vendorCreditNumber: number,
      creditAccountId: String(allowance._id), creditDate: new Date().toISOString(),
      subTotal: amount, totalAmount: amount, status: 'Open'
    }, role);

    const posted = await makeCredit('CREDIT-1', 60);
    assert.equal(posted.status, 201, JSON.stringify(posted.body));
    assert.equal(posted.body.data.remainingCredits, 60);
    assert.equal((await Bill.findById(first._id))?.balanceDue, 100);
    assert.equal((await makeCredit('credit-1', 20)).status, 409);
    assert.equal((await makeCredit('CREDIT-OVER', 41)).status, 409);
    const creditId = posted.body.data._id;
    const creditPath = '/credits/' + creditId;
    const alloc = (requestId: string, action: 'Apply' | 'Unapply', items: { billId: string; amount: number }[], role = 'admin') =>
      call('POST', creditPath + '/allocations', { action, requestId, reason: action === 'Unapply' ? 'Correct allocation' : '', items }, role);
    const primary = (amount: number) => ({ billId: String(first._id), amount });
    const alternate = (amount: number) => ({ billId: String(second._id), amount });
    const options = await call('GET', creditPath + '/allocations');
    assert.equal(options.status, 200, JSON.stringify(options.body));
    assert.equal(options.body.data.length, 2);
    assert.equal((await alloc('denied', 'Apply', [primary(20)], 'clerk')).status, 403);

    const entryCount = await LedgerEntry.countDocuments({ orgId });
    const initial = await alloc('setup', 'Apply', [primary(20), alternate(20)]);
    assert.equal(initial.status, 200, JSON.stringify(initial.body));
    assert.equal(initial.body.data.remainingCredits, 20);
    const replay = await alloc('setup', 'Apply', [primary(20), alternate(20)]);
    assert.equal(replay.status, 200);
    assert.equal((await alloc('setup', 'Apply', [primary(10)])).status, 409);
    assert.equal((await Bill.findById(first._id))?.balanceDue, 80);
    assert.equal((await Bill.findById(second._id))?.balanceDue, 80);
    assert.equal(await LedgerEntry.countDocuments({ orgId }), entryCount);
    assert.equal((await AdvancedReportsService.getVendorBalances(orgId))[0].balanceDue, 140);

    const lock = await TransactionLock.create({ orgId, purchasesLockDate: new Date(Date.now() + 86_400_000) });
    assert.equal((await alloc('locked', 'Unapply', [primary(20)])).status, 409);
    assert.equal((await call('POST', creditPath + '/reverse', { reason: 'Incorrect supplier credit' })).status, 409);
    await lock.deleteOne();
    const undone = await alloc('unapply', 'Unapply', [primary(20)]);
    assert.equal(undone.status, 200, JSON.stringify(undone.body));
    const reopened = await Bill.findById(first._id);
    assert.equal(reopened?.balanceDue, 100);
    assert.equal(await matchedBillReversalBlocker(orgId, reopened!), null);
    assert.equal(undone.body.data.remainingCredits, 40);
    assert.equal((await AdvancedReportsService.getVendorBalances(orgId))[0].balanceDue, 140);
    const race = await Promise.all([alloc('race-a', 'Apply', [alternate(40)]), alloc('race-b', 'Apply', [alternate(40)])]);
    assert.deepEqual(race.map(result => result.status).sort(), [200, 409]);

    assert.equal((await call('POST', creditPath + '/reverse', { reason: 'Unauthorized' }, 'clerk')).status, 403);
    assert.equal((await call('POST', creditPath + '/reverse', { reason: 'Wrong org' }, 'admin', 'different')).status, 404);
    const original = await LedgerEntry.findOne({ orgId, transactionId: creditId }).lean();
    // Applied amounts must be released first, so a reversal never changes a bill balance silently.
    assert.equal((await call('POST', creditPath + '/reverse', { reason: 'Incorrect supplier credit' })).status, 409);
    const released = await alloc('release', 'Unapply', [alternate(60)]);
    assert.equal(released.status, 200, JSON.stringify(released.body));
    const [reverse, repeat] = await Promise.all([
      call('POST', creditPath + '/reverse', { reason: 'Incorrect supplier credit' }),
      call('POST', creditPath + '/reverse', { reason: 'Incorrect supplier credit' })
    ]);
    assert.equal(reverse.status, 200, JSON.stringify(reverse.body));
    assert.equal(reverse.body.data.reversal.ledgerEntryId, repeat.body.data.reversal.ledgerEntryId);
    assert.equal((await Bill.findById(second._id))?.balanceDue, 100);
    assert.equal((await Item.findById(item._id))?.stock, 0);
    const opposite = await LedgerEntry.findById(reverse.body.data.reversal.ledgerEntryId).lean();
    assert.equal(String(opposite?.reversalOfId), String(original?._id));
    assert.deepEqual(opposite?.lines.map(line => [String(line.accountId), line.debit, line.credit]),
      original?.lines.map(line => [String(line.accountId), line.credit, line.debit]));
    const detail = await call('GET', creditPath);
    for (const product of ['books', 'billing', 'inventory']) {
      const productPath = '/api/v1/' + product + '/purchases/vendor-credits/' + creditPath.split('/').pop();
      assert.equal((await call('GET', productPath)).status, 200);
      assert.equal((await call('GET', productPath + '/allocations')).status, 409);
      assert.equal((await call('GET', productPath, undefined, 'clerk')).status, 403);
      assert.equal((await call('GET', productPath, undefined, 'admin', String(new mongoose.Types.ObjectId()))).status, 403);
    }
    assert.equal(detail.body.data.ledgerEntries.length, 2);
    assert.equal(detail.body.data.allocationHistory.length, 5);
    assert.equal((await AdvancedReportsService.getVendorBalances(orgId))[0].balanceDue, 200);

    await ApprovalWorkflowService.setModuleRule(orgId, 'vendor_credits', { isActive: true, autoApproveBelowThreshold: false });
    const pending = await makeCredit('CREDIT-PENDING', 15, 'clerk');
    assert.equal(pending.status, 201, JSON.stringify(pending.body));
    assert.equal(pending.body.data.approvalStatus, 'Pending');
    assert.equal(await LedgerEntry.exists({ orgId, transactionId: pending.body.data._id }), null);
    assert.equal((await AdvancedReportsService.getVendorBalances(orgId))[0].balanceDue, 200);
    await ApprovalWorkflowService.approveTransaction({
      orgId, module: 'vendor_credits', documentId: pending.body.data._id, approverUser: admin, approverRole: null
    });
    assert.equal((await VendorCredit.findById(pending.body.data._id))?.remainingCredits, 15);
    assert.ok(await LedgerEntry.exists({ orgId, transactionId: pending.body.data._id }));
    assert.equal((await Item.findById(item._id))?.stock, 0);
  } finally {
    mock.restoreAll();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
