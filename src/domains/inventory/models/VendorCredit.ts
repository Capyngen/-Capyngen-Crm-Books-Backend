import { sourceTaxPlugin } from '../../books/services/SourceTaxPlugin';
import mongoose, { Schema, Document } from 'mongoose';

export interface IVendorCreditItem {
  itemId?: mongoose.Types.ObjectId;
  account: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface IVendorCredit extends Document {
  currency?: string;
  exchangeRate?: number;
  baseTotal?: number;
  baseCurrency?: string;
  postingTotalMinor?: number;
  returnClearingBaseMinor?: number;
  returnWithheld?: number;
  replacedSupplierReturnId?: string;
  replacementCreditId?: mongoose.Types.ObjectId;
  orgId?: string;
  companyId?: string;
  vendorId: mongoose.Types.ObjectId;
  vendorCreditNumber: string;
  vendorCreditKey?: string;
  creditDate: Date;
  referenceNumber?: string;
  approvalStatus?: 'Draft' | 'Pending' | 'Approved' | 'Rejected';
  rejectionReason?: string;
  managedSettlement?: boolean;
  supplierReturnId?: string;
  returnTax?: number;
  returnedBillLines?: { receiptLineId: string; quantity: number; netMinor: number; netBaseMinor?: number }[];
  creditAccountId?: mongoose.Types.ObjectId;
  postingId?: mongoose.Types.ObjectId;
  allocationHistory?: {
    requestId?: string;
    action: 'Apply' | 'Unapply' | 'Reverse';
    allocations: { billId: mongoose.Types.ObjectId; amountApplied: number }[];
    date: Date;
    actor: string;
    reason?: string;
    ledgerIds?: mongoose.Types.ObjectId[];
  }[];
  reversal?: {
    date: Date; reason: string; reversedBy: string; reversedByName?: string;
    ledgerEntryId: mongoose.Types.ObjectId; journalId: mongoose.Types.ObjectId;
  };
  billId?: mongoose.Types.ObjectId;
  lineItems: IVendorCreditItem[];
  subTotal: number;
  totalAmount: number;
  taxTotal?: number;
  remainingCredits?: number;
  source?: 'books' | 'billing' | 'inventory' | 'pos' | 'system';
  status: 'Draft' | 'Open' | 'Closed' | 'Void';
  refunds: {
    date: Date;
    amount: number;
    reference: string;
    accountId?: mongoose.Types.ObjectId;
    ledgerId?: mongoose.Types.ObjectId;
    actorId?: string;
    bankAmount?: number; bankCurrency?: string; baseAmount?: number; creditBaseAmount?: number;
    reversal?: { date: Date; reason: string; actorId: string; ledgerId?: mongoose.Types.ObjectId };
  }[];
  appliedToBills: {
    billId: mongoose.Types.ObjectId;
    amountApplied: number;
  }[];
}

const VendorCreditSchema = new Schema({
  currency: { type: String },
  exchangeRate: { type: Number },
  baseTotal: { type: Number },
  baseCurrency: String, replacedSupplierReturnId: String, replacementCreditId: Schema.Types.ObjectId, postingTotalMinor: Number, returnClearingBaseMinor: Number, returnWithheld: Number,
  orgId: { type: String },
  companyId: { type: String },
  vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
  vendorCreditNumber: { type: String, required: true },
  vendorCreditKey: String,
  accountingBackfillRevision: { type: Number, select: false },
  creditDate: { type: Date, required: true },
  referenceNumber: { type: String },
  approvalStatus: { type: String, enum: ['Draft', 'Pending', 'Approved', 'Rejected'] },
  rejectionReason: String,
  managedSettlement: Boolean,
  supplierReturnId: String, returnTax: Number,
  returnedBillLines: [{ _id: false, receiptLineId: String, quantity: Number, netMinor: Number, netBaseMinor: Number }],
  creditAccountId: { type: Schema.Types.ObjectId, ref: 'ChartOfAccount' },
  postingId: { type: Schema.Types.ObjectId, ref: 'LedgerEntry' },
  allocationHistory: [{
    requestId: String,
    action: { type: String, enum: ['Apply', 'Unapply', 'Reverse'], required: true },
    allocations: [{ billId: Schema.Types.ObjectId, amountApplied: Number, _id: false }],
    date: { type: Date, required: true },
    actor: { type: String, required: true },
    reason: { type: String, maxlength: 500 }, ledgerIds: [Schema.Types.ObjectId]
  }],
  reversal: {
    type: new Schema({
      date: Date, reason: { type: String, maxlength: 500 }, reversedBy: String, reversedByName: String,
      ledgerEntryId: { type: Schema.Types.ObjectId, ref: 'LedgerEntry' },
      journalId: { type: Schema.Types.ObjectId, ref: 'Journal' }
    }, { _id: false }),
    default: undefined
  },
  billId: { type: Schema.Types.ObjectId, ref: 'BooksBill' },
  lineItems: [{
    itemId: { type: Schema.Types.ObjectId, ref: 'Product' },
    account: { type: String, required: true },
    quantity: { type: Number, required: true },
    rate: { type: Number, required: true },
    discountAmount: { type: Number, min: 0 },
    amount: { type: Number, required: true }
  }],
  subTotal: { type: Number, required: true },
  discount: { type: Number, min: 0 }, adjustment: Number,
  taxWithheldType: { type: String, enum: ['none', 'TDS', 'TCS'] }, taxWithheldAmount: { type: Number, min: 0 },
  totalAmount: { type: Number, required: true },
  taxTotal: { type: Number, min: 0 },
  remainingCredits: { type: Number, default: 0 },
  source: { type: String, enum: ['books', 'billing', 'inventory', 'pos', 'system'], default: 'books', index: true },
  status: { type: String, enum: ['Draft', 'Open', 'Closed', 'Void'], default: 'Open' },
  refunds: [{
    date: { type: Date, required: true },
    amount: { type: Number, required: true },
    reference: { type: String }, accountId: Schema.Types.ObjectId, ledgerId: Schema.Types.ObjectId, actorId: String, bankAmount: Number, bankCurrency: String, baseAmount: Number, creditBaseAmount: Number, reversal: { type: new Schema({ date: Date, reason: String, actorId: String, ledgerId: Schema.Types.ObjectId }, { _id: false }), default: undefined }
  }],
  appliedToBills: [{
    billId: { type: Schema.Types.ObjectId, ref: 'BooksBill' },
    amountApplied: { type: Number, required: true }
  }]
}, { timestamps: true });

VendorCreditSchema.plugin(sourceTaxPlugin, { kind: 'VendorCredit' });

VendorCreditSchema.index({ orgId: 1, vendorId: 1, vendorCreditKey: 1 }, {
  unique: true, partialFilterExpression: { vendorCreditKey: { $type: 'string' } }
});
VendorCreditSchema.index({ billId: 1 });
VendorCreditSchema.index({ orgId: 1, supplierReturnId: 1 }, { unique: true, partialFilterExpression: { supplierReturnId: { $type: 'string' } } });
VendorCreditSchema.index({ 'appliedToBills.billId': 1 });

export default mongoose.models.VendorCredit || mongoose.model<IVendorCredit>('VendorCredit', VendorCreditSchema);
