import InventoryCostCorrection from '../../inventory/models/InventoryCostCorrection';
import mongoose from 'mongoose';
import LandedCost from '../../inventory/models/LandedCost';
import { lockAccountingState } from './accountingState';
import Bill from '../../inventory/models/Bill';
import PurchaseOrder from '../../inventory/models/PurchaseOrder';
import { receiptError } from '../../inventory/services/PurchaseReceivingService';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import Journal from '../models/Journal';
import LedgerEntry from '../models/LedgerEntry';
import { LedgerService } from './ledgerService';
import { matchedBillReversalBlocker } from './MatchedBillSettlement';
import { purchaseAmountMinor } from './PurchaseMatchLedger';
import { TransactionLockError } from './transactionLockService';

export async function reverseMatchedVendorBill(
  orgId: string,
  id: string,
  reasonInput: unknown,
  actor: { id: string; name?: string }
) {
  if (!mongoose.isValidObjectId(id)) throw receiptError('Bill not found', 404);
  const reason = typeof reasonInput === 'string' ? reasonInput.trim() : '';
  if (!reason || reason.length > 500) throw receiptError('Enter a reversal reason of 1 to 500 characters', 400);

  try {
    return await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const bill = await Bill.findOne(scopedIdFilter(id, orgId)).session(session);
      if (!bill) throw receiptError('Bill not found', 404);
      const billId = String(bill._id);
      if (await LandedCost.exists({ orgId, billId, status: 'Applied' }).session(session)) throw receiptError('Reverse applied landed-cost allocations before reversing their source bill');
      const corrections = await InventoryCostCorrection.find({ orgId, billId: bill._id, status: 'Applied' }).session(session);
      const closed = await LandedCost.find({ orgId, _id: { $in: corrections.flatMap(row => row.reversesLandedCostId ? [row.reversesLandedCostId] : []) }, status: 'Cancelled' }).select('_id').session(session);
      const closedIds = new Set(closed.map(row => String(row._id)));
      const correctionBalance = corrections.filter(row => !row.reversesLandedCostId || !closedIds.has(String(row.reversesLandedCostId))).reduce((sum, row) => sum + row.amountMinor, 0);
      if (correctionBalance !== 0 || await mongoose.connection.collection('stocksourceaccounting').findOne({ orgId, status: 'Posted', 'chargeMatches.billId': billId }, { session })) throw receiptError('Reverse or amend inventory source-cost accounting before reversing this supplier bill');
      if (!bill.matchedReceiptBill) throw receiptError('This reversal is for receipt-matched vendor bills');
      if (bill.status === 'Void' && bill.reversal) return bill;

      const blocker = await matchedBillReversalBlocker(orgId, bill, session);
      if (blocker) throw receiptError(blocker);

      const po = bill.purchaseOrderId && await PurchaseOrder.findOneAndUpdate(
        scopedIdFilter(String(bill.purchaseOrderId), orgId),
        { $inc: { billRevision: 1 } },
        { session, returnDocument: 'after' }
      );
      if (!po) throw receiptError('Reconcile the linked purchase order before reversing this bill');

      const originals = await LedgerEntry.find({ orgId, transactionId: billId, transactionType: 'Bill', status: 'Posted' })
        .session(session).limit(2).lean();
      const originalJournal = await Journal.findOne({ orgId, journalNumber: 'JRN-Bill-' + billId, status: 'Published' })
        .session(session);
      if (originals.length !== 1 || !originalJournal || originalJournal.reversedById) {
        throw receiptError('Reconcile the original posting before reversing this bill');
      }

      const [original] = originals;
      const debit = original.lines.reduce((total, line) => total + purchaseAmountMinor(line.debit), 0);
      const credit = original.lines.reduce((total, line) => total + purchaseAmountMinor(line.credit), 0);
      if (!original.lines.length || debit !== credit || debit !== (bill.matchedPostingTotalMinor ?? purchaseAmountMinor(bill.totalAmount))) {
        throw receiptError('The original posting does not reconcile to the bill');
      }

      const date = new Date();
      const description = 'Reversal of ' + bill.billNumber;
      const lines = original.lines.map(line => ({
        accountId: String(line.accountId), debit: line.credit, credit: line.debit,
        contactId: line.contactId?.toString(), branchId: line.branchId?.toString(),
        projectId: line.projectId?.toString(), reportingTagIds: line.reportingTagIds?.map(String),
        description
      }));
      const ledger = await LedgerService.postTransaction(orgId, billId + '_REVERSAL', 'BillReversal', date, lines, {
        session, currency: original.currency, reversalOfId: original._id
      });
      const journal = await new Journal({
        orgId, date, journalNumber: 'JRN-BillReversal-' + billId, referenceNumber: bill.billNumber,
        notes: description + '. ' + reason, reportingMethod: 'accrual', currency: original.currency,
        lineItems: lines.map(line => ({
          account: line.accountId, debits: line.debit, credits: line.credit, contact: line.contactId, description
        })),
        total: debit / 100, subTotal: debit / 100, status: 'Published', reversalOfId: originalJournal._id
      }).save({ session });

      await originalJournal.updateOne({ $set: { reversedById: journal._id, reversalReason: reason } }, { session });
      bill.status = 'Void';
      bill.balanceDue = 0;
      bill.set('vendorInvoiceKey', undefined);
      bill.reversal = { reason, date, reversedBy: actor.id, reversedByName: actor.name, ledgerEntryId: ledger._id, journalId: journal._id };
      return bill.save({ session });
    });
  } catch (error) {
    if (error instanceof TransactionLockError) throw Object.assign(error, { statusCode: 409 });
    throw error;
  }
}
