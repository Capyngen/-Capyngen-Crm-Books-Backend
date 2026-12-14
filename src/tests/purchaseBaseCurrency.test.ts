import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import Item from '../domains/inventory/models/Item';
import Vendor from '../domains/inventory/models/Vendor';
import PurchaseOrder from '../domains/inventory/models/PurchaseOrder';
import VendorCredit from '../domains/inventory/models/VendorCredit';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import { receivePurchaseOrder, confirmPurchaseReceiptPrint, inspectPurchaseReceipt } from '../domains/inventory/services/PurchaseReceivingService';
import { createMatchedVendorBill } from '../domains/books/services/PurchaseBillMatchingService';
import { postMatchedVendorCredit } from '../domains/books/services/MatchedVendorCreditService';
const uri = process.env.ERP_TEST_MONGO_URI;

test('purchase accrual, matched bill and financial supplier credit use the configured company base currency', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_purchase_currency_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'USD' });
    await mongoose.connection.db!.createCollection('purchasereceives');
    const item = await Item.create({ orgId, name: 'QA USD component', stock: 0 });
    const vendor = await Vendor.create({ orgId, displayName: 'QA USD supplier', currency: 'USD' });
    const po = await PurchaseOrder.create({ orgId, poNumber: 'QA-USD-PO', vendorId: vendor._id, currency: 'USD', orderDate: new Date(), status: 'Issued',
      lineItems: [{ itemId: item._id, account: 'Inventory Asset', quantity: 5, rate: 10, amount: 50 }], subTotal: 50, totalAmount: 50 });
    const receipt = await receivePurchaseOrder(orgId, { purchaseOrderId: String(po._id), items: [{ purchaseOrderLineId: String(po.lineItems[0]._id), received: 5 }] }, 'qa');
    await confirmPurchaseReceiptPrint(orgId, String(receipt._id), 'qa');
    const lineId = receipt.items[0].lineId;
    await inspectPurchaseReceipt(orgId, String(receipt._id), [{ receiptLineId: lineId, accepted: 5, rejected: 0 }], 'qa', true);
    const accrual = await LedgerEntry.findOne({ orgId, transactionId: String(receipt._id) });
    assert.equal(accrual?.currency, 'USD'); assert.equal(accrual?.lines.reduce((sum, line) => sum + line.debit, 0), 50);
    const bill = await createMatchedVendorBill(orgId, String(po._id), { vendorInvoiceNumber: 'QA-USD-BILL', billDate: new Date().toISOString().slice(0, 10),
      taxTotal: 0, invoiceTotal: 50, items: [{ receiptLineId: lineId, quantity: 5, unitPrice: 10 }] }, 'qa', async () => false);
    assert.equal(bill.currency, 'USD');
    const allowance = await ChartOfAccount.create({ orgId, accountName: 'QA USD allowance', accountType: 'Expense' });
    const credit = new VendorCredit({ orgId, vendorId: vendor._id, billId: bill._id, currency: 'USD', creditAccountId: allowance._id,
      managedSettlement: true, vendorCreditNumber: 'QA-USD-CREDIT', creditDate: new Date(), subTotal: 5, totalAmount: 5, lineItems: [], status: 'Open', approvalStatus: 'Approved' });
    await mongoose.connection.transaction(async session => { await credit.save({ session }); await postMatchedVendorCredit(orgId, credit, session); await credit.save({ session }); });
    assert.equal((await LedgerEntry.findOne({ orgId, transactionId: String(credit._id) }))?.currency, 'USD');
  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
