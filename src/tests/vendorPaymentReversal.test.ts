import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { superadminAnswers } from './support/superadmin';
import express from 'express';
import mongoose from 'mongoose';
import { ApprovalWorkflowService } from '../core/services/ApprovalWorkflowService';
import Bill from '../domains/inventory/models/Bill';
import Item from '../domains/inventory/models/Item';
import PurchaseOrder from '../domains/inventory/models/PurchaseOrder';
import Vendor from '../domains/inventory/models/Vendor';
import {
  confirmPurchaseReceiptPrint, inspectPurchaseReceipt, receivePurchaseOrder
} from '../domains/inventory/services/PurchaseReceivingService';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import PaymentMade from '../domains/books/models/PaymentMade';
import TransactionLock from '../domains/books/models/TransactionLock';
import { createPaymentMade, getPaymentMadeById, reversePaymentMade } from '../domains/books/controllers/paymentMadeController';
import { createMatchedVendorBill } from '../domains/books/services/PurchaseBillMatchingService';
import { matchedBillReversalBlocker } from '../domains/books/services/MatchedBillSettlement';

const mongoUri = process.env.ERP_TEST_MONGO_URI;

test('vendor payment approval and reversal restore exact matched bill allocations', { skip: !mongoUri }, async () => {
  assert.match(mongoUri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//, 'Use an isolated local MongoDB replica set');
  const orgId = new mongoose.Types.ObjectId().toString();
  const admin = { _id: new mongoose.Types.ObjectId().toString(), role: 'Admin', isAdmin: true };
  const clerk = { _id: new mongoose.Types.ObjectId().toString(), role: 'Employee' };
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_vendor_payments_' + orgId });

  const app = express();
  app.use(express.json(), (req, _res, next) => {
    (req as any).org = { _id: req.get('x-test-org') || orgId };
    (req as any).user = req.get('x-test-role') === 'clerk' ? clerk : admin;
    next();
  });
  app.get('/payments/:id', getPaymentMadeById);
  app.post('/payments', createPaymentMade);
  app.post('/payments/:id/reverse', reversePaymentMade);
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) =>
    res.status(error.statusCode || 500).json({ message: error.message }));
  const server = await new Promise<ReturnType<typeof app.listen>>(resolve => {
    const running = app.listen(0, '127.0.0.1', () => resolve(running));
  });
  const address = server.address() as { port: number };
  const post = async (path: string, body: object, role = 'admin', org = orgId) => {
    const response = await fetch('http://127.0.0.1:' + address.port + path, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-test-role': role, 'x-test-org': org },
      body: JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  };

  try {
    superadminAnswers(orgId, ['accounts-purchases-payments-made']);
    await mongoose.connection.collection('companyprofiles').insertOne({ _id: new mongoose.Types.ObjectId(orgId), subdomain: 'qa-payments' });
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([Bill.init(), PaymentMade.init(), LedgerEntry.init(), ChartOfAccount.init()]);
    await mongoose.connection.db!.createCollection('purchasereceives');
    const item = await Item.create({ orgId, name: 'Test part' });
    const vendor = await Vendor.create({ orgId, displayName: 'Test supplier' });
    const bank = await ChartOfAccount.create({ orgId, accountName: 'Test checking', accountType: 'Bank', status: 'Active' });
    const po = await PurchaseOrder.create({
      orgId, vendorId: vendor._id, poNumber: 'TEST-PO', status: 'Issued', orderDate: new Date(),
      lineItems: [{ itemId: item._id, account: 'Inventory Asset', quantity: 25, rate: 10, amount: 250 }],
      subTotal: 250, totalAmount: 250
    });
    const purchaseOrderId = String(po._id);
    const receipt = await receivePurchaseOrder(orgId, {
      purchaseOrderId, items: [{ purchaseOrderLineId: String(po.lineItems[0]._id), received: 25 }]
    }, admin._id);
    await confirmPurchaseReceiptPrint(orgId, String(receipt._id), admin._id);
    const receiptLineId = receipt.items[0].lineId;
    await inspectPurchaseReceipt(orgId, String(receipt._id), [{ receiptLineId, accepted: 25, rejected: 0 }], admin._id, true);
    const bill = await createMatchedVendorBill(orgId, purchaseOrderId, {
      vendorInvoiceNumber: 'INV-TEST-PAYMENT', billDate: new Date().toISOString().slice(0, 10),
      taxTotal: 0, invoiceTotal: 250, items: [{ receiptLineId, quantity: 25, unitPrice: 10 }]
    }, admin._id, async () => false);

    const makePayment = (number: string, amount: number, applied = amount, role = 'admin') =>
      post('/payments', {
        vendorId: String(vendor._id), paidThrough: String(bank._id), paymentNumber: number, requestId: number, referenceNumber: 'QA-' + number,
        paymentMode: 'Bank Transfer', paymentDate: new Date().toISOString(), amount,
        bills: [{ billId: String(bill._id), amountApplied: applied }]
      }, role);
    const reverse = (id: string, role = 'admin', org = orgId, confirmed = true) =>
      post('/payments/' + id + '/reverse', { reason: 'Bank returned the payment', confirmed }, role, org);

    const mismatch = await makePayment('MISMATCH', 61, 60);
    assert.equal(mismatch.status, 409, JSON.stringify(mismatch.body));
    const first = await makePayment('PAY-ONE', 60);
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.equal((await Bill.findById(bill._id))?.balanceDue, 190);
    const original = await LedgerEntry.findOne({ orgId, transactionId: first.body.data._id }).lean();
    assert.equal(String(original?.lines.find(line => line.credit === 60)?.accountId), String(bank._id));

    await ApprovalWorkflowService.setModuleRule(orgId, 'payments_made', { isActive: true, autoApproveBelowThreshold: false });
    const pending = await makePayment('PAY-TWO', 190, 190, 'clerk');
    assert.equal(pending.status, 201, JSON.stringify(pending.body));
    const pendingId = pending.body.data._id;
    assert.equal(pending.body.data.status, 'Open');
    assert.equal(await LedgerEntry.exists({ orgId, transactionId: pendingId }), null);
    assert.equal((await Bill.findById(bill._id))?.balanceDue, 190);
    assert.equal((await reverse(pendingId)).status, 409);

    const lock = await TransactionLock.create({ orgId, bankingLockDate: new Date(Date.now() + 86_400_000) });
    const approval = { orgId, module: 'payments_made', documentId: pendingId, approverUser: admin, approverRole: null };
    await assert.rejects(ApprovalWorkflowService.approveTransaction(approval), /transaction is locked/);
    assert.equal((await PaymentMade.findById(pendingId))?.status, 'Open');
    assert.equal((await reverse(first.body.data._id)).status, 409);
    await lock.deleteOne();
    await ApprovalWorkflowService.approveTransaction(approval);
    assert.equal((await Bill.findById(bill._id))?.status, 'Paid');

    const paymentId = first.body.data._id;
    assert.equal((await reverse(paymentId, 'clerk')).status, 403);
    assert.equal((await reverse(paymentId, 'admin', 'other-org')).status, 404);
    assert.equal((await reverse(paymentId, 'admin', orgId, false)).status, 400);
    const [reversed, duplicate] = await Promise.all([reverse(paymentId), reverse(paymentId)]);
    assert.equal(reversed.status, 200, JSON.stringify(reversed.body));
    assert.equal(reversed.body.data.reversal.ledgerEntryId, duplicate.body.data.reversal.ledgerEntryId);
    const afterFirst = await Bill.findById(bill._id);
    assert.deepEqual([afterFirst?.status, afterFirst?.balanceDue], ['Partially Paid', 60]);
    const opposite = await LedgerEntry.findById(reversed.body.data.reversal.ledgerEntryId).lean();
    assert.equal(String(opposite?.reversalOfId), String(original?._id));
    assert.deepEqual(opposite?.lines.map(line => [String(line.accountId), line.debit, line.credit]),
      original?.lines.map(line => [String(line.accountId), line.credit, line.debit]));

    assert.equal((await reverse(pendingId)).status, 200);
    const reopened = await Bill.findById(bill._id);
    assert.deepEqual([reopened?.status, reopened?.balanceDue], ['Open', 250]);
    assert.equal(await matchedBillReversalBlocker(orgId, reopened!), null);

    const detail = await fetch('http://127.0.0.1:' + address.port + '/payments/' + paymentId);
    assert.equal(detail.status, 200);
    const payload = await detail.json();
    assert.equal(payload.data.reversal.reason, 'Bank returned the payment');
    assert.equal(payload.data.reversalAuthorized, false);
    assert.equal(payload.data.reversalLedger.lines.find((line: { debit: number }) => line.debit === 60).accountName, 'Test checking');

    const legacy = await PaymentMade.create({
      orgId, vendorId: vendor._id, paymentType: 'Bill Payment', amount: 60, status: 'Closed',
      paidThrough: 'Test checking', paymentNumber: 'LEGACY', paymentMode: 'Bank Transfer', paymentDate: new Date(),
      bills: [{ billId: bill._id, amountApplied: 60 }]
    });
    await LedgerEntry.create({
      orgId, transactionId: String(legacy._id), transactionType: 'PaymentMade', date: new Date(), lines: original?.lines
    });
    assert.equal((await reverse(String(legacy._id))).status, 409);
    await Bill.updateOne({ _id: bill._id }, { $set: { balanceDue: 190 } });
    assert.equal((await reverse(String(legacy._id))).status, 200);
    assert.equal((await Bill.findById(bill._id))?.balanceDue, 250);

  } finally {
    mock.restoreAll();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
