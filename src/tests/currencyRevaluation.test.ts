import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { CurrencyService } from '../domains/books/services/currencyService';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import CurrencyAdjustment from '../domains/books/models/CurrencyAdjustment';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import ExchangeRate from '../domains/books/models/ExchangeRate';
import TransactionLock from '../domains/books/models/TransactionLock';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import { LedgerService } from '../domains/books/services/ledgerService';
import Invoice from '../domains/billing/models/Invoice';
import Bill from '../domains/inventory/models/Bill';
import Customer from '../domains/billing/models/Customer';
import { recordManualReceipt } from '../domains/billing/services/ManualCustomerReceiptService';

const uri = process.env.ERP_TEST_MONGO_URI;
test('currency revaluation uses outstanding balances and previous valuations with atomic rollback', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_currency_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR', enabledCurrencies: ['USD'] });
    const accounts = await ChartOfAccount.create([
      { orgId, accountName: 'QA AR', accountType: 'Accounts Receivable' }, { orgId, accountName: 'QA AP', accountType: 'Accounts Payable' },
      { orgId, accountName: 'QA Income', accountType: 'Income' }, { orgId, accountName: 'QA Expense', accountType: 'Expense' }
    ]);
    const customer = await Customer.create({ orgId, name: 'QA currency customer', type: 'individual' });
    const invoice = await Invoice.create({ orgId, customer: customer._id, invoiceNumber: 'QA-FX-INV', currency: 'USD', exchangeRate: 80,
      subTotal: 100, total: 100, balanceDue: 40, invoiceDate: new Date(), status: 'PartiallyPaid' });
    const vendor = new mongoose.Types.ObjectId();
    const bill = await Bill.create({ orgId, vendorId: vendor, billNumber: 'QA-FX-BILL', billDate: new Date(), currency: 'USD', exchangeRate: 80,
      subTotal: 200, totalAmount: 200, balanceDue: 50, status: 'Partially Paid', lineItems: [] });
    await LedgerService.postTransaction(orgId, String(invoice._id), 'Invoice', new Date(), [
      { accountId: String(accounts[0]._id), debit: 8000, contactId: String(customer._id) }, { accountId: String(accounts[2]._id), credit: 8000 }
    ]);
    await LedgerService.postTransaction(orgId, String(bill._id), 'Bill', new Date(), [
      { accountId: String(accounts[3]._id), debit: 16000 }, { accountId: String(accounts[1]._id), credit: 16000, contactId: String(vendor) }
    ]);
    const first = await CurrencyService.runCurrencyAdjustment(orgId, 'USD', new Date(), 90);
    assert.equal(first.totalGainOrLoss, -100);
    assert.equal(first.details.find((line: any) => line.transactionId === String(invoice._id)).foreignBalance, 40);
    const second = await CurrencyService.runCurrencyAdjustment(orgId, 'USD', new Date(), 95);
    assert.equal(second.totalGainOrLoss, -50);
    assert.equal(await CurrencyService.getInvoiceCurrentBaseBalance(String(invoice._id), orgId), 3800);
    await assert.rejects(CurrencyService.runCurrencyAdjustment(orgId, 'USD', new Date(), 95), /No outstanding/);
    await assert.rejects(CurrencyService.getExchangeRate(orgId, 'EUR', new Date()), /Record an exchange rate/);
    await assert.rejects(recordManualReceipt(orgId, 'qa', { customer: String(customer._id), amount: 10, paymentMode: 'Cash',
      invoices: [{ invoice: String(invoice._id), amountApplied: 10 }] }), /foreign-currency settlement/);
    assert.equal((await Invoice.findById(invoice._id))?.balanceDue, 40);
    await assert.rejects(CurrencyService.reverseCurrencyAdjustment(orgId, String(first._id), 'QA reversal', 'qa'), /later currency/);
    await assert.rejects(CurrencyService.reverseCurrencyAdjustment(String(new mongoose.Types.ObjectId()), String(second._id), 'QA tenant isolation', 'qa'), /not found/);
    const [reversed] = await Promise.all([
      CurrencyService.reverseCurrencyAdjustment(orgId, String(second._id), 'QA reversal', 'qa'),
      CurrencyService.reverseCurrencyAdjustment(orgId, String(second._id), 'QA concurrent reversal', 'qa')
    ]);
    assert.equal(reversed.status, 'Reversed');
    assert.equal(await CurrencyService.getInvoiceCurrentBaseBalance(String(invoice._id), orgId), 3600);
    await CurrencyService.reverseCurrencyAdjustment(orgId, String(second._id), 'QA duplicate', 'qa');
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: String(second._id) + '_REVERSAL' }), 1);
    const reversal = await LedgerEntry.findOne({ orgId, transactionId: String(second._id) + '_REVERSAL' });
    const original = await LedgerEntry.findOne({ orgId, transactionId: String(second._id) });
    assert.deepEqual(reversal!.lines.map(line => [line.debit, line.credit]), original!.lines.map(line => [line.credit, line.debit]));
    await Invoice.updateOne({ _id: invoice._id }, { $set: { balanceDue: 39 } });
    await assert.rejects(CurrencyService.reverseCurrencyAdjustment(orgId, String(first._id), 'QA changed source', 'qa'), /source changed/);
    await TransactionLock.create({ orgId, allLockDate: new Date(Date.now() + 86400_000) });
    await assert.rejects(CurrencyService.runCurrencyAdjustment(orgId, 'USD', new Date(), 100), /locked/);
    await assert.rejects(CurrencyService.reverseCurrencyAdjustment(orgId, String(first._id), 'QA locked', 'qa'), /locked/);
    assert.equal(await CurrencyAdjustment.countDocuments({ orgId }), 2);
    assert.equal(await ExchangeRate.countDocuments({ orgId }), 2);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
