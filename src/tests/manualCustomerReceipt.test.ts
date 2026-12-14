import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import Customer from '../domains/billing/models/Customer';
import Invoice from '../domains/billing/models/Invoice';
import PaymentReceived from '../domains/billing/models/PaymentReceived';
import { WebhookSubscription, LifecycleEvent } from '../core/models/WebhookSubscription';
import { WebhookOutbox } from '../domains/billing/services/WebhookOutboxService';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import { CurrencyService } from '../domains/books/services/currencyService';
import { LedgerService } from '../domains/books/services/ledgerService';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import { recordManualReceipt, reverseManualReceipt, updateManualReceiptMetadata } from '../domains/billing/services/ManualCustomerReceiptService';

const mongoUri = process.env.ERP_TEST_MONGO_URI;

test('manual customer receipt posts atomically and reversal restores the balance once', { skip: !mongoUri }, async () => {
  assert.match(mongoUri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_manual_customer_receipt_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([Customer.init(), Invoice.init(), PaymentReceived.init(), LedgerEntry.init()]);
    const customer = await Customer.create({ orgId, companyId: orgId, name: 'QA customer', displayName: 'QA customer', type: 'individual' });
    const invoice = await Invoice.create({
      orgId, companyId: orgId, customer: customer._id, invoiceNumber: 'QA-INV-01',
      total: 100, subTotal: 100, balanceDue: 100, status: 'Open', approvalStatus: 'Approved'
    });
    const input = (amount: number, applied: number) => ({
      customer: String(customer._id), amount, paymentMode: 'Cash', depositTo: 'Petty Cash',
      source: 'billing', invoices: [{ invoice: String(invoice._id), amountApplied: applied }]
    });
    await assert.rejects(recordManualReceipt(orgId, 'qa', input(10, 20)), /covering the invoice allocations/);
    await assert.rejects(recordManualReceipt(orgId, 'qa', input(200, 150)), /does not reconcile/);
    assert.equal((await Invoice.findById(invoice._id))?.balanceDue, 100);
    assert.equal(await PaymentReceived.countDocuments({ orgId }), 0);
    const request = { ...input(30, 30), requestId: 'qa-receipt' };
    const [{ payment }, replay] = await Promise.all([
      recordManualReceipt(orgId, 'qa', request), recordManualReceipt(orgId, 'qa', request)
    ]);
    assert.equal(String(replay.payment._id), String(payment._id));
    const id = String(payment._id);
    assert.equal((await Invoice.findById(invoice._id))?.balanceDue, 70);
    await assert.rejects(updateManualReceiptMetadata(orgId, id, { amount: 20 }), /Reverse and record/);
    assert.equal((await updateManualReceiptMetadata(orgId, id, { referenceNumber: 'CASH-QA' })).referenceNumber, 'CASH-QA');
    const reversal = await Promise.all([
      reverseManualReceipt(orgId, id, 'qa', 'Correct cash amount'),
      reverseManualReceipt(orgId, id, 'qa', 'Correct cash amount')
    ]);
    assert.ok(reversal.every(receipt => receipt.status === 'Void'));
    assert.equal((await Invoice.findById(invoice._id))?.balanceDue, 100);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: id + '_REVERSAL', transactionType: 'PaymentReceivedReversal' }), 1);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});


test('receipts reconcile withholding, fees, foreign settlement and valuation reversals', { skip: !mongoUri }, async () => {
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_receipt_settlement_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR', enabledCurrencies: ['USD'] });
    const customer = await Customer.create({ orgId, name: 'QA FX receipt', type: 'individual' });
    const accounts = await ChartOfAccount.create([
      { orgId, accountName: 'Accounts Receivable', accountType: 'Accounts Receivable' },
      { orgId, accountName: 'QA Income', accountType: 'Income' }
    ]);
    const invoice = await Invoice.create({ orgId, customer: customer._id, invoiceNumber: 'QA-FX-RECEIPT', total: 100,
      subTotal: 100, balanceDue: 100, currency: 'USD', exchangeRate: 80, status: 'Open' });
    await LedgerService.postTransaction(orgId, String(invoice._id), 'Invoice', new Date(), [
      { accountId: String(accounts[0]._id), debit: 8000, contactId: String(customer._id) },
      { accountId: String(accounts[1]._id), credit: 8000 }
    ], { currency: 'INR' });
    const valuation = await CurrencyService.runCurrencyAdjustment(orgId, 'USD', new Date(), 90);
    const input = { customer: String(customer._id), amount: 50, currency: 'USD', exchangeRate: 95, paymentMode: 'Bank Transfer',
      taxDeducted: true, taxType: 'TDS', taxAmount: 5, bankCharges: 1,
      invoices: [{ invoice: String(invoice._id), amountApplied: 50 }], requestId: 'qa-fx-receipt' };
    const { payment } = await recordManualReceipt(orgId, 'qa', input);
    assert.equal(payment.netDeposit, 44);
    assert.equal(payment.baseTotal, 4750);
    assert.equal((await Invoice.findById(invoice._id))?.balanceDue, 50);
    const entry = await LedgerEntry.findOne({ orgId, transactionId: String(payment._id) });
    assert.equal(entry!.currency, 'INR');
    const amountFor = async (name: string) => {
      const account = await ChartOfAccount.findOne({ orgId, accountName: name });
      return entry!.lines.filter(line => String(line.accountId) === String(account?._id));
    };
    assert.equal((await amountFor('Bank Account'))[0].debit, 4180);
    assert.equal((await amountFor('Withholding Tax Receivable'))[0].debit, 475);
    assert.equal((await amountFor('Bank Charges'))[0].debit, 95);
    assert.equal((await amountFor('Realized Exchange Gain/Loss'))[0].credit, 750);
    assert.equal((await amountFor('Unrealized Exchange Gain/Loss'))[0].debit, 500);
    await assert.rejects(recordManualReceipt(orgId, 'qa', { ...input, taxAmount: 4 }), /different payment/);
    await assert.rejects(updateManualReceiptMetadata(orgId, String(payment._id), { bankCharges: 0 }), /Reverse and record/);
    const later = await CurrencyService.runCurrencyAdjustment(orgId, 'USD', new Date(), 100);
    await assert.rejects(reverseManualReceipt(orgId, String(payment._id), 'qa', 'QA ordering'), /later currency adjustments/);
    await CurrencyService.reverseCurrencyAdjustment(orgId, String(later._id), 'QA undo later valuation', 'qa');
    await reverseManualReceipt(orgId, String(payment._id), 'qa', 'QA reverse settlement');
    assert.equal((await Invoice.findById(invoice._id))?.balanceDue, 100);
    assert.equal(await CurrencyService.getInvoiceCurrentBaseBalance(String(invoice._id), orgId), 9000);
    await assert.rejects(CurrencyService.reverseCurrencyAdjustment(orgId, String(valuation._id), 'QA changed source', 'qa'), /source changed/);
    const localInvoice = await Invoice.create({ orgId, customer: customer._id, invoiceNumber: 'QA-WITHHOLDING', total: 100,
      balanceDue: 100, currency: 'INR', exchangeRate: 1, status: 'Open' });
    const localInput = { ...input, requestId: 'qa-local-receipt', currency: 'INR', exchangeRate: 1, amount: 100,
      taxAmount: 10, bankCharges: 2, invoices: [{ invoice: String(localInvoice._id), amountApplied: 100 }] };
    await WebhookSubscription.create({ orgId, url: 'https://example.invalid/qa-receipt', events: ['invoice.paid'], secret: 'qa-test-only-receipt-key' });
    const local = await recordManualReceipt(orgId, 'qa', localInput);
    await recordManualReceipt(orgId, 'qa', localInput);
    assert.equal(await LifecycleEvent.countDocuments({ orgId, eventType: 'invoice.paid' }), 1);
    assert.equal(await WebhookOutbox.countDocuments({ orgId, state: 'Pending' }), 1);
    assert.equal(local.payment.netDeposit, 88);
    assert.equal((await Invoice.findById(localInvoice._id))?.status, 'Paid');
    await reverseManualReceipt(orgId, String(local.payment._id), 'qa', 'QA reverse local receipt');
    assert.equal((await Invoice.findById(localInvoice._id))?.balanceDue, 100);
    await assert.rejects(recordManualReceipt(orgId, 'qa', { ...localInput, requestId: 'qa-negative', bankCharges: -0.001 }), /non-negative/);
    await assert.rejects(recordManualReceipt(orgId, 'qa', { ...localInput, requestId: 'qa-excess-tax', invoices: [], amount: 100 }), /Withholding/);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
