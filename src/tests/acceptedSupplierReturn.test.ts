import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import VendorCredit from '../domains/inventory/models/VendorCredit';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';
import { confirmBilledReturnCredit } from '../domains/books/services/BilledSupplierReturnAccounting';
import { changeMatchedCreditAllocation, recordSupplierCreditRefund } from '../domains/books/services/MatchedVendorCreditService';
import Bill from '../domains/inventory/models/Bill';
import InboundSerial from '../domains/inventory/models/InboundSerial';
import Item from '../domains/inventory/models/Item';
import PurchaseOrder from '../domains/inventory/models/PurchaseOrder';
import Putaway from '../domains/inventory/models/Putaway';
import StockLedger from '../domains/inventory/models/StockLedger';
import SupplierReturn from '../domains/inventory/models/SupplierReturn';
import Vendor from '../domains/inventory/models/Vendor';
import Warehouse from '../domains/inventory/models/Warehouse';
import Journal from '../domains/books/models/Journal';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import TransactionLock from '../domains/books/models/TransactionLock';
import { createMatchedVendorBill, getPurchaseBillMatch } from '../domains/books/services/PurchaseBillMatchingService';
import { reverseMatchedVendorBill } from '../domains/books/services/MatchedBillReversalService';
import {
  confirmPurchaseReceiptPrint, getReceivablePurchaseOrder, inspectPurchaseReceipt, purchaseReceivesCollection, receivePurchaseOrder
} from '../domains/inventory/services/PurchaseReceivingService';
import { completeReceivingPutaway, createReceivingPutaway } from '../domains/inventory/services/ReceivingPutawayService';
import { createSupplierReturn, getSupplierReturns, transitionSupplierReturn } from '../domains/inventory/services/SupplierReturnService';

const mongoUri = process.env.ERP_TEST_MONGO_URI;

test('accepted-stock returns reconcile GRNI, billed supplier credits, refunds, and approved replacements', { skip: !mongoUri }, async () => {
  assert.match(mongoUri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//, 'Use an isolated local MongoDB replica set');
  const orgId = new mongoose.Types.ObjectId().toString();
  const actor = { userId: new mongoose.Types.ObjectId().toString(), name: 'QA Warehouse', role: 'Admin' };
  await mongoose.connect(mongoUri!, { dbName: 'erp_test_stored_return_' + orgId });

  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([InboundSerial.init(), Item.init(), Bill.init(), Putaway.init(), StockLedger.init(), SupplierReturn.init()]);
    await mongoose.connection.db!.createCollection('purchasereceives');
    const item = await Item.create({ orgId, name: 'QA serial unit', sku: 'QA-RTV-S', trackingType: 'Serial', stock: 0 });
    const vendor = await Vendor.create({ orgId, displayName: 'QA vendor' });
    const warehouse = await Warehouse.create({ orgId, name: 'QA warehouse', code: 'QA-WH', bins: [
      { binCode: 'A', name: 'A' }, { binCode: 'B', name: 'B' }
    ] });
    const po = await PurchaseOrder.create({
      orgId, vendorId: vendor._id, poNumber: 'PO-QA-RETURN', orderDate: new Date(), status: 'Issued',
      lineItems: [{ itemId: item._id, account: 'Inventory Asset', quantity: 6, rate: 20, amount: 120 }],
      subTotal: 120, totalAmount: 120
    });
    const purchaseOrderId = String(po._id);
    const serialNumbers = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2'];
    const receipt = await receivePurchaseOrder(orgId, { purchaseOrderId,
      items: [{ purchaseOrderLineId: String(po.lineItems[0]._id), received: 6, serialNumbers }]
    }, actor.userId);
    const receiptId = String(receipt._id);
    const receiptLineId = receipt.items[0].lineId;
    const list = () => getSupplierReturns(orgId, receiptId);
    const putaway = (targetBin: string, serials: string[]) => createReceivingPutaway(orgId, {
      purchaseReceive: receiptId, receiptLineId, quantity: serials.length, serialNumbers: serials, targetBin,
      warehouseId: String(warehouse._id)
    });
    await confirmPurchaseReceiptPrint(orgId, receiptId, actor.userId);
    await inspectPurchaseReceipt(orgId, receiptId, [{ receiptLineId, accepted: 6, rejected: 0, acceptedSerialNumbers: serialNumbers }], actor.userId, true);
    const taskA = await putaway('A', serialNumbers.slice(0, 4));
    const taskB = await putaway('B', serialNumbers.slice(4));
    const submit = (requestId: string, serials: string[], taskId = String(taskA._id)) =>
      createSupplierReturn(orgId, receiptId, {
        source: 'Accepted Stock', resolution: requestId === 'dispatch-retry' ? 'Replacement' : 'Credit', requestId, reason: 'Order overage', items: [{
          receiptLineId, putawayId: taskId, quantity: serials.length, serialNumbers: serials
        }]
      }, actor);
    await assert.rejects(submit('before-putaway', ['A1']), /available completed putaway/);
    await completeReceivingPutaway(orgId, String(taskA._id), actor);
    await completeReceivingPutaway(orgId, String(taskB._id), actor);
    assert.deepEqual((await list()).lines, []);
    await assert.rejects(getSupplierReturns('other-org', receiptId), /not found/);
    await assert.rejects(submit('wrong-bin', ['B1']), /unavailable in this putaway bin/);
    const cancelled = await submit('cancelled-return', ['a1']);
    await transitionSupplierReturn(orgId, receiptId, String(cancelled._id), 'cancel', 'Picking cancelled', actor);

    const draft = await submit('dispatch-retry', ['a1', 'A2']);
    assert.equal(String((await submit('dispatch-retry', ['A2', 'A1']))._id), String(draft._id));
    assert.equal((await Item.findById(item._id))?.stock, 6);
    assert.equal((await list()).acceptedLines.find(line => line.bin === 'A')?.available, 2);
    await assert.rejects(submit('competing-return', ['A1']), /unavailable in this putaway bin/);
    const dispatch = () =>
      transitionSupplierReturn(orgId, receiptId, String(draft._id), 'dispatch', 'COLLECTED-1', actor);

    const bill = (vendorInvoiceNumber: string, quantity: number, taxTotal = 0) => createMatchedVendorBill(orgId, purchaseOrderId, {
      vendorInvoiceNumber, billDate: new Date().toISOString().slice(0, 10), taxTotal, invoiceTotal: quantity * 20 + taxTotal,
      items: [{ receiptLineId, quantity, unitPrice: 20 }]
    }, actor.userId, async () => false);

    const lateBill = await bill('LATE-MATCH', 5);
    await assert.rejects(dispatch(), /Invoiced goods require a linked supplier credit/);
    await reverseMatchedVendorBill(orgId, String(lateBill._id), 'Invoice entered against wrong goods', { id: actor.userId });
    const remainingBill = await bill('VALID-MATCH', 2, 4);

    const lock = await TransactionLock.create({ orgId, purchasesLockDate: new Date(Date.now() + 86400000) });
    await assert.rejects(dispatch(), /transaction is locked/i);
    assert.equal((await Item.findById(item._id))?.stock, 6);
    assert.equal(await InboundSerial.countDocuments({ orgId, status: 'Stored' }), 6);
    assert.equal(await StockLedger.countDocuments({ orgId, referenceDocNumber: draft.returnNumber }), 0);
    assert.equal((await SupplierReturn.findById(draft._id))?.status, 'Ready to Dispatch');
    await lock.deleteOne();

    const results = await Promise.all([dispatch(), dispatch()]);
    assert.ok(results.every(record => record.status === 'Dispatched' && record.items[0].accrualReversalMinor === 4000));
    const remaining = await Item.findById(item._id);
    assert.equal(remaining?.stock, 4);
    assert.equal(remaining?.warehouseStock.find((entry: { bin: string }) => entry.bin === 'A').availableStock, 2);
    assert.equal(await InboundSerial.countDocuments({ orgId, status: 'Stored' }), 4);
    const savedReceipt = await purchaseReceivesCollection().findOne({ _id: receipt._id });
    assert.equal(savedReceipt?.items[0].accepted, 6);
    assert.equal(savedReceipt?.items[0].returnedFromStock, 2);
    const movements = await StockLedger.find({ orgId, referenceDocNumber: draft.returnNumber }).lean();
    assert.equal(movements.length, 1);
    assert.equal(movements[0].fromLocation.code, 'A');
    assert.deepEqual(movements[0].serialNumbers, ['A1', 'A2']);
    assert.equal(String(movements[0].putawayId), String(taskA._id));

    const original = await LedgerEntry.findOne({ orgId, transactionId: receiptId }).lean();
    const grni = original?.lines.find(line => line.credit === 120)?.accountId;
    const inventory = original?.lines.find(line => line.debit === 120)?.accountId;
    assert.ok(grni && inventory);
    const ledger = await LedgerEntry.find({ orgId, transactionId: String(draft._id), transactionType: 'PurchaseReceiptReturn' }).lean();
    assert.equal(ledger.length, 1);
    assert.ok(ledger[0].lines.some(line => String(line.accountId) === String(grni) && line.debit === 40));
    assert.ok(ledger[0].lines.some(line => String(line.accountId) === String(inventory) && line.credit === 40));
    assert.equal(await Journal.countDocuments({ orgId, referenceNumber: draft.returnNumber, status: 'Published' }), 1);
    assert.equal((await Bill.findById(remainingBill._id))?.balanceDue, 44);
    const matchable = (await getPurchaseBillMatch(orgId, purchaseOrderId, true)).lines[0];
    assert.equal(matchable.available, 2);
    assert.equal(matchable.remainingAmountMinor, 4000);

    await transitionSupplierReturn(orgId, receiptId, String(draft._id), 'acknowledge', 'SUPPLIER-OK', actor);
    assert.equal((await SupplierReturn.findById(draft._id))?.status, 'Acknowledged');

    assert.equal((await getReceivablePurchaseOrder(orgId, purchaseOrderId)).lines[0].remaining, 0);
    assert.equal((await getReceivablePurchaseOrder(orgId, purchaseOrderId, String(draft._id))).lines[0].remaining, 2);
    const replacement = await receivePurchaseOrder(orgId, { purchaseOrderId, replacementReturnId: String(draft._id),
      items: [{ purchaseOrderLineId: String(po.lineItems[0]._id), received: 2, serialNumbers: ['R-1', 'R-2'] }]
    }, actor.userId);
    assert.equal(replacement.replacementReturnId, String(draft._id));
    assert.equal((await getReceivablePurchaseOrder(orgId, purchaseOrderId, String(draft._id))).lines[0].remaining, 0);

    const billed = await createSupplierReturn(orgId, receiptId, {
      source: 'Accepted Stock', billId: String(remainingBill._id), requestId: 'billed-return',
      reason: 'Supplier agreed to credit invoiced goods',
      items: [{ receiptLineId, putawayId: String(taskB._id), quantity: 1, serialNumbers: ['B1'] }]
    }, actor);
    await assert.rejects(transitionSupplierReturn(orgId, receiptId, String(billed._id), 'dispatch', 'RETURN-B1', actor,
      async () => false), /Restore the Vendor Credits feature/);
    assert.equal((await SupplierReturn.findById(billed._id))?.status, 'Ready to Dispatch');
    assert.equal(await VendorCredit.countDocuments({ orgId, supplierReturnId: String(billed._id) }), 0);
    const billedDispatch = await transitionSupplierReturn(orgId, receiptId, String(billed._id), 'dispatch', 'RETURN-B1', actor);
    assert.ok(billedDispatch.vendorCreditId);
    const id = String(billedDispatch.vendorCreditId);
    assert.equal((await VendorCredit.findById(id))?.status, 'Draft');
    assert.equal((await Bill.findById(remainingBill._id))?.balanceDue, 44);
    await assert.rejects(reverseMatchedVendorBill(orgId, String(remainingBill._id), 'Cannot reverse linked return', { id: actor.userId }), /credit is linked/);
    await assert.rejects(confirmBilledReturnCredit(orgId, id, { supplierCreditNumber: 'CREDIT-1', tax: 5, total: 25 }), /original bill totals/);
    const creditInput = { supplierCreditNumber: 'CREDIT-1', tax: 2, total: 22 };
    const [{ status }, replay] = await Promise.all([
      confirmBilledReturnCredit(orgId, id, creditInput), confirmBilledReturnCredit(orgId, id, creditInput)
    ]);
    assert.equal(status, 'Open');
    assert.equal(replay.remainingCredits, 22);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: id, transactionType: 'VendorCredit' }), 1);
    await changeMatchedCreditAllocation(orgId, id, {
      action: 'Apply', requestId: 'BILL-CREDIT-1', items: [{ billId: String(remainingBill._id), amount: 10 }]
    }, { id: actor.userId });
    assert.equal((await Bill.findById(remainingBill._id))?.balanceDue, 34);
    const bank = await ChartOfAccount.create({ orgId, accountName: 'QA Bank', accountType: 'Bank', status: 'Active' });
    const refund = { reference: 'BANK-REF-1', accountId: String(bank._id), amount: 12 };
    await recordSupplierCreditRefund(orgId, id, refund, { id: actor.userId });
    await recordSupplierCreditRefund(orgId, id, refund, { id: actor.userId });
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionType: 'VendorCreditRefund' }), 1);
    assert.equal((await VendorCredit.findById(id))?.status, 'Closed');
    await assert.rejects(changeMatchedCreditAllocation(orgId, id, {
      action: 'Apply', requestId: 'OVER-ALLOCATE', items: [{ billId: String(remainingBill._id), amount: 1 }]
    }, { id: actor.userId }), /exceeds the available/);
    assert.equal((await getPurchaseBillMatch(orgId, purchaseOrderId, true)).lines[0].available, 2);


    const batch = await Item.create({ orgId, name: 'QA batch unit', sku: 'QA-RTV-B', trackingType: 'Batch', stock: 0 });
    const standalonePO = await PurchaseOrder.create({
      orgId, vendorId: vendor._id, poNumber: 'PO-QA-STANDALONE', orderDate: new Date(), status: 'Issued',
      lineItems: [{ itemId: batch._id, account: 'Inventory Asset', quantity: 5, rate: 8, amount: 40 }],
      subTotal: 40, totalAmount: 40
    });
    const standaloneReceipt = await receivePurchaseOrder(orgId, {
      purchaseOrderId: String(standalonePO._id),
      items: [{ purchaseOrderLineId: String(standalonePO.lineItems[0]._id), received: 5, batchNumber: 'BATCH-1' }]
    }, actor.userId);
    const batchReceiptId = String(standaloneReceipt._id);
    const batchLineId = standaloneReceipt.items[0].lineId;
    await confirmPurchaseReceiptPrint(orgId, batchReceiptId, actor.userId);
    await inspectPurchaseReceipt(orgId, batchReceiptId, [{ receiptLineId: batchLineId, accepted: 5, rejected: 0 }], actor.userId);
    const batchTask = await createReceivingPutaway(orgId, {
      purchaseReceive: batchReceiptId, receiptLineId: batchLineId, quantity: 5,
      warehouseId: String(warehouse._id), targetBin: 'B'
    });
    await completeReceivingPutaway(orgId, String(batchTask._id), actor);
    const batchReturn = await createSupplierReturn(orgId, batchReceiptId, {
      source: 'Accepted Stock', requestId: 'batch-return', reason: 'Supplier agreed to take back unopened goods',
      items: [{ receiptLineId: batchLineId, putawayId: String(batchTask._id), quantity: 3 }]
    }, actor);
    const sendBatch = () => transitionSupplierReturn(orgId, batchReceiptId, String(batchReturn._id),
      'dispatch', 'BATCH-HANDOVER', actor);
    await Item.updateOne({ _id: batch._id }, { $set: { 'warehouseStock.0.committedStock': 3 } });
    await assert.rejects(sendBatch(), /no longer has sufficient uncommitted stock/);
    await Item.updateOne({ _id: batch._id }, { $set: { 'warehouseStock.0.committedStock': 2 } });
    await sendBatch();
    const batchStock = await Item.findById(batch._id);
    assert.equal(batchStock?.stock, 2);
    assert.equal(batchStock?.batches[0]?.quantity, 2);
    assert.equal(batchStock?.warehouseStock[0]?.availableStock, 0);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: String(batchReturn._id) }), 0);

  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
