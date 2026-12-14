import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import mongoose from 'mongoose';
import Customer from '../domains/billing/models/Customer';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import PaymentReceived from '../domains/billing/models/PaymentReceived';
import Bill from '../domains/inventory/models/Bill';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import { previewHistoricalPostings, backfillHistoricalPostings } from '../domains/books/services/HistoricalPostingService';
import CreditNote from '../domains/billing/models/CreditNote';
import VendorCredit from '../domains/inventory/models/VendorCredit';
import Journal from '../domains/books/models/Journal';
import { previewMatchedBillRecovery, recoverMatchedBillPosting } from '../domains/books/services/MatchedBillPostingRecovery';
import { previewManagedCreditRecovery, recoverManagedCreditPosting } from '../domains/books/services/ManagedCreditPostingRecovery';
import Item from '../domains/inventory/models/Item';
import ApprovalRequest from '../core/models/ApprovalRequest';
import { ApprovalWorkflowService } from '../core/services/ApprovalWorkflowService';
import { NotificationService } from '../core/services/NotificationService';

const uri = process.env.ERP_TEST_MONGO_URI;
test('historical receipt and bill posting preserves sources and rolls back failed batches', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_historical_posting_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    const accounts = await ChartOfAccount.create([
      { orgId, accountName: 'QA Cash', accountType: 'Cash' }, { orgId, accountName: 'QA AR', accountType: 'Accounts Receivable' },
      { orgId, accountName: 'QA AP', accountType: 'Accounts Payable' }, { orgId, accountName: 'QA Expense', accountType: 'Expense' },
      { orgId, accountName: 'QA Input Tax', accountType: 'Other Current Asset' }
    ]);
    const paymentMapping = { deposit: String(accounts[0]._id), receivable: String(accounts[1]._id) };
    const billMapping = { payable: String(accounts[2]._id), expense: String(accounts[3]._id), tax: String(accounts[4]._id) };
    const receipt = await PaymentReceived.create({ orgId, customer: new mongoose.Types.ObjectId(), amount: 100, paymentDate: new Date(),
      paymentNumber: 'QA-REC-1', paymentMode: 'Cash', status: 'Unused', unusedAmount: 100 });
    const versions = Object.fromEntries((await previewHistoricalPostings(orgId, 'payments')).rows.map(row => [row.id, row.version]));
    await Promise.all([backfillHistoricalPostings(orgId, 'payments', [String(receipt._id)], paymentMapping, versions),
      backfillHistoricalPostings(orgId, 'payments', [String(receipt._id)], paymentMapping, versions)]);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: String(receipt._id) }), 1);
    assert.equal((await PaymentReceived.findById(receipt._id))?.unusedAmount, 100);
    const bill = await Bill.create({ orgId, vendorId: new mongoose.Types.ObjectId(), billNumber: 'QA-BILL-1', billDate: new Date(),
      subTotal: 100, taxTotal: 18, totalAmount: 118, balanceDue: 118, status: 'Open',
      lineItems: [{ account: 'QA Expense', quantity: 1, rate: 100, amount: 100 }] });
    const billVersions = Object.fromEntries((await previewHistoricalPostings(orgId, 'bills')).rows.map(row => [row.id, row.version]));
    await backfillHistoricalPostings(orgId, 'bills', [String(bill._id)], billMapping, billVersions);
    const posting = await LedgerEntry.findOne({ orgId, transactionId: String(bill._id) });
    assert.equal(posting?.lines.reduce((sum, line) => sum + line.debit, 0), 118);
    assert.equal((await Bill.findById(bill._id))?.balanceDue, 118);
    const good = await PaymentReceived.create({ orgId, customer: receipt.customer, amount: 20, paymentNumber: 'QA-REC-2', paymentMode: 'Cash' });
    const bad = await PaymentReceived.create({ orgId, customer: receipt.customer, amount: 20, bankCharges: 5, paymentNumber: 'QA-REC-3', paymentMode: 'Cash' });
    const nextVersions = Object.fromEntries((await previewHistoricalPostings(orgId, 'payments')).rows.map(row => [row.id, row.version]));
    await assert.rejects(backfillHistoricalPostings(orgId, 'payments', [String(good._id), String(bad._id)], paymentMapping, nextVersions), /charges/);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: { $in: [String(good._id), String(bad._id)] } }), 0);
    await PaymentReceived.updateOne({ _id: good._id }, { $set: { amount: 25 } });
    await assert.rejects(backfillHistoricalPostings(orgId, 'payments', [String(good._id)], paymentMapping, nextVersions), /Source values changed/);
    await assert.rejects(backfillHistoricalPostings(String(new mongoose.Types.ObjectId()), 'payments', [String(good._id)], paymentMapping, nextVersions), /active INR accounts/);

    const revenue = await ChartOfAccount.create({ orgId, accountName: 'QA Revenue', accountType: 'Income' });
    const customerCredit = await CreditNote.create({ orgId, customer: receipt.customer, creditNoteNumber: 'QA-CREDIT-1',
      status: 'Open', subTotal: 30, total: 30, items: [] });
    const creditVersions = Object.fromEntries((await previewHistoricalPostings(orgId, 'customer-credits')).rows.map(row => [row.id, row.version]));
    await backfillHistoricalPostings(orgId, 'customer-credits', [String(customerCredit._id)],
      { receivable: paymentMapping.receivable, revenue: String(revenue._id) }, creditVersions);
    const customerPosting = await LedgerEntry.findOne({ orgId, transactionId: String(customerCredit._id) });
    assert.equal(customerPosting?.lines.find(line => String(line.accountId) === paymentMapping.receivable)?.credit, 30);
    const vendorCredit = await VendorCredit.create({ orgId, vendorId: bill.vendorId, vendorCreditNumber: 'QA-VC-1', creditDate: new Date(),
      status: 'Open', subTotal: 20, totalAmount: 20, lineItems: [] });
    const vendorVersions = Object.fromEntries((await previewHistoricalPostings(orgId, 'vendor-credits')).rows.map(row => [row.id, row.version]));
    await backfillHistoricalPostings(orgId, 'vendor-credits', [String(vendorCredit._id)],
      { payable: billMapping.payable, expense: billMapping.expense }, vendorVersions);
    assert.equal((await LedgerEntry.findOne({ orgId, transactionId: String(vendorCredit._id) }))?.lines[0].debit, 20);

    const grni = await ChartOfAccount.create({ orgId, accountName: 'QA GRNI', accountType: 'Other Current Liability' });
    const matched = await Bill.create({ orgId, vendorId: bill.vendorId, billNumber: 'QA-MATCHED', billDate: new Date('2026-11-01'),
      subTotal: 100, taxTotal: 18, totalAmount: 118, balanceDue: 118, status: 'Open', matchedReceiptBill: true,
      lineItems: [{ account: 'QA GRNI', quantity: 1, rate: 100, amount: 100, matchedAmountMinor: 10000 }] });
    const sourceJournal = await Journal.create({ orgId, journalNumber: 'JRN-Bill-' + String(matched._id), referenceNumber: matched.billNumber,
      date: new Date('2026-11-01'), notes: 'Original GRNI settlement', reportingMethod: 'accrual', status: 'Published',
      lineItems: [{ account: String(grni._id), debits: 100, credits: 0 }, { account: billMapping.tax, debits: 18, credits: 0 },
        { account: billMapping.payable, debits: 0, credits: 118, contact: String(bill.vendorId) }] });
    const recovery = await previewMatchedBillRecovery(orgId, String(matched._id));
    await Promise.all([recoverMatchedBillPosting(orgId, String(matched._id), recovery.version), recoverMatchedBillPosting(orgId, String(matched._id), recovery.version)]);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: String(matched._id) }), 1);
    assert.equal(await Journal.countDocuments({ orgId, journalNumber: sourceJournal.journalNumber }), 1);
    assert.equal((await LedgerEntry.findOne({ orgId, transactionId: String(matched._id) }))?.date.toISOString(), '2026-11-01T00:00:00.000Z');

    const outputTax = await ChartOfAccount.create({ orgId, accountName: 'QA Output Tax', accountType: 'Other Current Liability' });
    const taxedCustomer = await CreditNote.create({ orgId, customer: receipt.customer, creditNoteNumber: 'QA-TAX-CN', status: 'Open',
      subTotal: 100, taxTotal: 18, total: 118, items: [] });
    const taxedVersions = Object.fromEntries((await previewHistoricalPostings(orgId, 'customer-credits')).rows.map(row => [row.id, row.version]));
    await backfillHistoricalPostings(orgId, 'customer-credits', [String(taxedCustomer._id)],
      { receivable: paymentMapping.receivable, revenue: String(revenue._id), tax: String(outputTax._id) }, taxedVersions);
    assert.equal((await LedgerEntry.findOne({ orgId, transactionId: String(taxedCustomer._id) }))?.lines.find(line => String(line.accountId) === String(outputTax._id))?.debit, 18);
    const taxedVendor = await VendorCredit.create({ orgId, vendorId: bill.vendorId, vendorCreditNumber: 'QA-TAX-VC', creditDate: new Date(),
      status: 'Open', subTotal: 100, taxTotal: 18, totalAmount: 118, lineItems: [] });
    const taxedVendorVersions = Object.fromEntries((await previewHistoricalPostings(orgId, 'vendor-credits')).rows.map(row => [row.id, row.version]));
    await backfillHistoricalPostings(orgId, 'vendor-credits', [String(taxedVendor._id)], billMapping, taxedVendorVersions);
    assert.equal((await LedgerEntry.findOne({ orgId, transactionId: String(taxedVendor._id) }))?.lines.find(line => String(line.accountId) === billMapping.tax)?.credit, 18);
    const managed = await VendorCredit.create({ orgId, vendorId: bill.vendorId, billId: matched._id, vendorCreditNumber: 'QA-MANAGED-VC',
      creditDate: new Date('2026-11-02'), status: 'Open', approvalStatus: 'Approved', managedSettlement: true,
      creditAccountId: accounts[3]._id, subTotal: 20, totalAmount: 20, remainingCredits: 20, lineItems: [] });
    await Journal.create({ orgId, journalNumber: 'JRN-VendorCredit-' + managed._id, referenceNumber: managed.vendorCreditNumber,
      date: new Date('2026-11-02'), notes: 'Original allowance journal', reportingMethod: 'accrual', status: 'Published',
      lineItems: [{ account: billMapping.payable, debits: 20, credits: 0, contact: String(bill.vendorId) }, { account: billMapping.expense, debits: 0, credits: 20 }] });
    const managedPreview = await previewManagedCreditRecovery(orgId, String(managed._id));
    await Promise.all([recoverManagedCreditPosting(orgId, String(managed._id), managedPreview.version), recoverManagedCreditPosting(orgId, String(managed._id), managedPreview.version)]);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: String(managed._id) }), 1);
    assert.equal((await VendorCredit.findById(managed._id))?.remainingCredits, 20);
    assert.ok((await VendorCredit.findById(managed._id))?.postingId);
    mock.method(NotificationService, 'notifyUser', async () => undefined);
    await Customer.create({ _id: receipt.customer, orgId, name: 'QA historical customer', type: 'individual' });
    const returnedItem = await Item.create({ orgId, name: 'QA physical return', sku: 'QA-PHYSICAL-RETURN', stock: 8, stockOnHand: 8 });
    const pendingCredit = await CreditNote.create({ orgId, customer: receipt.customer, creditNoteNumber: 'QA-APPROVAL-TAX',
      status: 'Draft', approvalStatus: 'Pending', creditNoteDate: new Date('2026-11-03'), subTotal: 100, taxTotal: 18, total: 118,
      items: [{ item: returnedItem._id, quantity: 1, rate: 100, amount: 100 }] });
    await ApprovalRequest.create({ orgId, module: 'credit_notes', entityId: String(pendingCredit._id), status: 'Pending', requestedBy: 'qa-staff' });
    await ApprovalWorkflowService.approveTransaction({ orgId, module: 'credit_notes', documentId: String(pendingCredit._id),
      approverUser: { _id: 'qa-admin', role: 'Admin' }, approverRole: null });
    assert.equal((await Item.findById(returnedItem._id))?.stock, 8);
    const approvedPosting = await LedgerEntry.findOne({ orgId, transactionId: String(pendingCredit._id) });
    assert.equal(approvedPosting?.date.toISOString(), '2026-11-03T00:00:00.000Z');
    assert.equal(approvedPosting?.lines.reduce((sum, line) => sum + line.debit, 0), 118);
  } finally {
    mock.restoreAll();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
