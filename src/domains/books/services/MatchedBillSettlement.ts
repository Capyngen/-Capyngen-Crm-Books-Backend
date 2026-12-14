import mongoose from 'mongoose';
import Bill, { type IBill } from '../../inventory/models/Bill';
import VendorCredit, { type IVendorCredit } from '../../inventory/models/VendorCredit';
import { receiptError } from '../../inventory/services/PurchaseReceivingService';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import PaymentMade, { type IPaymentMade } from '../models/PaymentMade';
import LedgerEntry from '../models/LedgerEntry';

export async function lockMatchedBillForSettlement(orgId: string, billId: string, session: mongoose.ClientSession) {
  return Bill.findOneAndUpdate({
    ...scopedIdFilter(billId, orgId), matchedReceiptBill: true
  }, { $inc: { settlementRevision: 1 } }, { session, returnDocument: 'after' });
}

export async function referencesMatchedBill(orgId: string, ids: unknown[]) {
  const billIds = ids.filter(id => mongoose.isValidObjectId(id));
  if (!billIds.length) return false;
  return Boolean(await Bill.exists({
    $and: [buildTenantFilter(orgId), { _id: { $in: billIds }, matchedReceiptBill: true }]
  }));
}

export async function matchedBillReversalBlocker(orgId: string, bill: IBill, session?: mongoose.ClientSession) {
  if (['Paid', 'Partially Paid'].includes(bill.status) ||
      (Number.isFinite(bill.balanceDue) && Math.abs(bill.balanceDue! - bill.totalAmount) >= 0.005)) {
    return 'Remove the payment or credit allocations before reversing this bill';
  }
  if (bill.status !== 'Open' || bill.approvalStatus !== 'Approved') return 'Only an approved, unpaid matched bill can be reversed';
  if (!Number.isFinite(bill.balanceDue)) return 'Reconcile the outstanding balance before reversing this bill';

  if (await mongoose.connection.collection('vendoradvances').findOne({ orgId, status: 'Posted', allocations: { $elemMatch: { billId: String(bill._id), reversedAt: { $exists: false } } } }, { session })) return 'Unapply supplier advances before reversing this bill';
  const tenant = buildTenantFilter(orgId);
  const payments = await PaymentMade.find({
    $and: [tenant, { bills: { $elemMatch: { billId: bill._id, amountApplied: { $gt: 0 } } } }]
  }).select('status reversal.ledgerEntryId').session(session ?? null).lean<IPaymentMade[]>();
  if (payments.some(payment => payment.status !== 'Void')) {
    return 'A payment is recorded or pending for this bill. Resolve it before posting the reversal';
  }

  const credits = await VendorCredit.find({ $and: [tenant, {
    $or: [
      { billId: bill._id, managedSettlement: { $ne: true } },
      { billId: bill._id, supplierReturnId: { $type: 'string' } },
      { billId: bill._id, managedSettlement: true, approvalStatus: 'Pending' },
      { appliedToBills: { $elemMatch: { billId: bill._id, amountApplied: { $gt: 0 } } } }
    ]
  }] }).select('status reversal.ledgerEntryId').session(session ?? null).lean<IVendorCredit[]>();
  if (credits.some(credit => credit.status !== 'Void')) {
    return 'A vendor credit is linked to this bill. Resolve it before posting the reversal';
  }

  // A status-only void may have left an effective settlement in the ledger.
  const voidIds = [...payments, ...credits].map(document => String(document._id));
  if (voidIds.length) {
    const originals = await LedgerEntry.find({ orgId, status: 'Posted', transactionId: { $in: voidIds } })
      .select('transactionId').session(session ?? null).lean();
    const settlements = new Map<string, { reversalId?: mongoose.Types.ObjectId; type: 'PaymentMadeReversal' | 'VendorCreditReversal' }>([
      ...payments.map(payment => [String(payment._id), {
        reversalId: payment.reversal?.ledgerEntryId, type: 'PaymentMadeReversal' as const
      }] as const),
      ...credits.map(credit => [String(credit._id), {
        reversalId: credit.reversal?.ledgerEntryId, type: 'VendorCreditReversal' as const
      }] as const)
    ]);
    for (const original of originals) {
      const settlement = settlements.get(original.transactionId);
      const reversed = settlement?.reversalId && await LedgerEntry.exists({
        orgId, _id: settlement.reversalId, reversalOfId: original._id, status: 'Posted', transactionType: settlement.type
      }).session(session ?? null);
      if (!reversed) return 'A voided settlement still has a ledger posting. Reconcile it before reversing this bill';
    }
  }
  return null;
}

export function validateMatchedBillSettlement(bill: IBill, vendorId: unknown, amount?: number) {
  if (String(bill.vendorId) !== String(vendorId) || !['Open', 'Partially Paid'].includes(bill.status) ||
      bill.approvalStatus !== 'Approved' ||
      (amount !== undefined && (!Number.isFinite(amount) || amount <= 0 || amount > (bill.balanceDue ?? 0)))) {
    throw receiptError('Use an approved bill for the same vendor with sufficient open balance');
  }
}
