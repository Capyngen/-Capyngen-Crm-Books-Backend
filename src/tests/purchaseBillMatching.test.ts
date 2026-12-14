import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import Bill from '../domains/inventory/models/Bill';
import Item from '../domains/inventory/models/Item';
import PurchaseOrder from '../domains/inventory/models/PurchaseOrder';
import Vendor from '../domains/inventory/models/Vendor';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import Journal from '../domains/books/models/Journal';
import TransactionLock from '../domains/books/models/TransactionLock';
import PaymentMade from '../domains/books/models/PaymentMade';
import VendorCredit from '../domains/inventory/models/VendorCredit';
import { reverseMatchedVendorBill } from '../domains/books/services/MatchedBillReversalService';
import {
  confirmPurchaseReceiptPrint, inspectPurchaseReceipt, receivePurchaseOrder
} from '../domains/inventory/services/PurchaseReceivingService';
import { createMatchedVendorBill, getPurchaseBillMatch } from '../domains/books/services/PurchaseBillMatchingService';

const mongoUri = process.env.ERP_TEST_MONGO_URI;

test('receipt matching and bill reversal preserve GRNI and release receipt quantities exactly once', { skip: !mongoUri }, async () => {
  assert.match(mongoUri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//, 'Use an isolated local MongoDB replica set');
  const orgId = new mongoose.Types.ObjectId().toString();
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_purchase_match_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Bill.init();
    await mongoose.connection.db!.createCollection('purchasereceives');
    const item = await Item.create({ orgId, name: 'Test part', stock: 0 });
    const vendor = await Vendor.create({ orgId, displayName: 'Test vendor' });
    const po = await PurchaseOrder.create({
      orgId, vendorId: vendor._id, poNumber: 'PO-TEST-MATCH', status: 'Issued', orderDate: new Date(),
      lineItems: [{ itemId: item._id, account: 'Inventory Asset', quantity: 100, rate: 10, amount: 1000 }],
      subTotal: 1000, totalAmount: 1000
    });
    const purchaseOrderId = String(po._id);
    const receipt = await receivePurchaseOrder(orgId, {
      purchaseOrderId, items: [{ purchaseOrderLineId: String(po.lineItems[0]._id), received: 80 }]
    }, 'test-operator');
    await confirmPurchaseReceiptPrint(orgId, String(receipt._id), 'test-operator');
    const receiptLineId = receipt.items[0].lineId;
    await inspectPurchaseReceipt(orgId, String(receipt._id), [{ receiptLineId, accepted: 75, rejected: 5 }], 'test-operator', true);

    const billDate = new Date().toISOString().slice(0, 10);
    const input = (vendorInvoiceNumber: string, quantity: number, unitPrice = 10) => ({
      vendorInvoiceNumber, billDate, taxTotal: 0, invoiceTotal: quantity * unitPrice,
      items: [{ receiptLineId, quantity, unitPrice }]
    });
    const bill = (number: string, quantity: number, rate = 10) =>
      createMatchedVendorBill(orgId, purchaseOrderId, input(number, quantity, rate), 'test-operator', async () => false);
    await assert.rejects(bill('PRICE-MISMATCH', 10, 11), /unit price differs/);
    const original = await createMatchedVendorBill(orgId, purchaseOrderId, {
      ...input('INV-1', 25), taxTotal: 45, invoiceTotal: 295
    }, 'test-operator', async () => false);
    await assert.rejects(bill('inv-1', 10), /already recorded/);
    const competing = await Promise.allSettled([bill('INV-2', 50), bill('INV-3', 50)]);
    assert.equal(competing.filter(result => result.status === 'fulfilled').length, 1);
    assert.deepEqual((await getPurchaseBillMatch(orgId, purchaseOrderId, true)).lines, []);
    assert.equal((await Item.findById(item._id))?.stock, 0);

    const receiptLedger = await LedgerEntry.findOne({ orgId, transactionId: String(receipt._id) }).lean();
    const grni = receiptLedger?.lines.find(line => line.credit === 750)?.accountId;
    assert.ok(grni);
    const entries = await LedgerEntry.find({ orgId }).lean();
    assert.equal(entries.length, 3);
    assert.equal(entries.flatMap(entry => entry.lines)
      .filter(line => String(line.accountId) === String(grni))
      .reduce((balance, line) => balance + line.credit - line.debit, 0), 0);

    const billId = String(original._id);
    const originalLedger = await LedgerEntry.findOne({ orgId, transactionId: billId }).lean();
    assert.ok(originalLedger);
    const actor = { id: 'authorized-user', name: 'QA Finance' };
    const reverse = (reason = 'Supplier invoice was entered against the wrong receipt') =>
      reverseMatchedVendorBill(orgId, billId, reason, actor);
    await assert.rejects(reverse('   '), /Enter a reversal reason/);
    await assert.rejects(reverseMatchedVendorBill('other-org', billId, 'Tenant isolation', actor), /Bill not found/);

    const payment = await PaymentMade.create({
      orgId, vendorId: vendor._id, paymentType: 'Bill Payment', amount: 25,
      paymentNumber: 'TEST-PENDING', paymentDate: new Date(), paymentMode: 'Cash', paidThrough: 'Cash',
      bills: [{ billId: original._id, amountApplied: 25 }], status: 'Open'
    });
    await assert.rejects(reverse(), /payment is recorded or pending/);
    await payment.updateOne({ status: 'Void' });

    const credit = await VendorCredit.create({
      orgId, vendorId: vendor._id, vendorCreditNumber: 'TEST-CREDIT', creditDate: new Date(),
      subTotal: 10, totalAmount: 10, appliedToBills: [{ billId: original._id, amountApplied: 10 }]
    });
    await assert.rejects(reverse(), /vendor credit is linked/);
    await credit.updateOne({ status: 'Void' });
    const unresolvedLedger = await LedgerEntry.create({
      orgId, transactionId: String(credit._id), transactionType: 'VendorCredit', date: new Date(),
      lines: originalLedger.lines
    });
    await assert.rejects(reverse(), /voided settlement still has a ledger posting/);
    await unresolvedLedger.updateOne({ status: 'Void' });

    const lock = await TransactionLock.create({ orgId, purchasesLockDate: new Date(Date.now() + 86400000) });
    await assert.rejects(reverse(), /transaction is locked/);
    assert.equal((await Bill.findById(billId))?.status, 'Open');
    assert.equal(await LedgerEntry.countDocuments({ orgId, reversalOfId: originalLedger._id }), 0);
    await lock.deleteOne();

    const [reversed, repeat] = await Promise.all([reverse(), reverse('Duplicate click')]);
    assert.equal(reversed.status, 'Void');
    assert.equal(reversed.balanceDue, 0);
    assert.equal(reversed.vendorInvoiceNumber, 'INV-1');
    assert.equal(String(reversed.reversal?.ledgerEntryId), String(repeat.reversal?.ledgerEntryId));
    assert.equal(await LedgerEntry.countDocuments({ orgId, reversalOfId: originalLedger._id }), 1);
    assert.equal((await LedgerEntry.findById(originalLedger._id))?.status, 'Posted');
    const reversal = await LedgerEntry.findById(reversed.reversal!.ledgerEntryId).lean();
    assert.deepEqual(reversal?.lines.map(line => [String(line.accountId), line.debit, line.credit, line.contactId]),
      originalLedger.lines.map(line => [String(line.accountId), line.credit, line.debit, line.contactId]));
    const originalJournal = await Journal.findOne({ orgId, journalNumber: 'JRN-Bill-' + billId });
    assert.equal(String(originalJournal?.reversedById), String(reversed.reversal?.journalId));
    const [released] = (await getPurchaseBillMatch(orgId, purchaseOrderId, true)).lines;
    assert.equal(released.available, 25);
    assert.equal(released.remainingAmountMinor, 25000);
    assert.equal((await Item.findById(item._id))?.stock, 0);
    const corrected = await bill('INV-1', 25);
    assert.notEqual(String(corrected._id), billId);
    assert.equal(corrected.status, 'Open');
    assert.deepEqual((await getPurchaseBillMatch(orgId, purchaseOrderId, true)).lines, []);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
