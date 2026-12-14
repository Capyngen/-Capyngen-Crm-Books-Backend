import mongoose, { Schema, Document } from 'mongoose';

export interface IPaymentMade extends Document {
  branchId?: mongoose.Types.ObjectId | string;
  projectId?: mongoose.Types.ObjectId | string;
  reportingTagIds?: (mongoose.Types.ObjectId | string)[];

  exchangeRate?: number;
  baseTotal?: number;
  bankReleasedUnrealizedMinor?: number;
  baseCurrency?: string; bankAmount?: number; bankCurrency?: string; bankCharges?: number; withholdingAmount?: number; withholdingAccountId?: string;
  postingTotalMinor?: number; postingFingerprint?: string;
  approvalAmount?: number;
  requestId?: string; requestFingerprint?: string;
  settlementSnapshots?: { billId: string; nativeMinor: number; carryingMinor: number; bookingMinor: number; rate: number }[];
  orgId?: string;
  companyId?: string;
  vendorId: mongoose.Types.ObjectId;
  paymentType: 'Bill Payment' | 'Vendor Advance';
  paymentNumber: string;
  amount: number;
  paymentDate: Date;
  paymentMode: string;
  currency?: string;
  paidThroughAccountId?: mongoose.Types.ObjectId;
  managedBillSettlement?: boolean;
  settlementLedgerEntryId?: mongoose.Types.ObjectId;
  reversal?: {
    reason: string;
    date: Date;
    reversedBy: string;
    reversedByName?: string;
    ledgerEntryId: mongoose.Types.ObjectId;
    journalId: mongoose.Types.ObjectId;
  };
  paidThrough: string;
  referenceNumber?: string;
  notes?: string;
  
  // For Vendor Advance
  depositTo?: string;
  tds?: {
    taxName: string;
    rate: number;
    act: string;
    section: string;
    isHigherRate: boolean;
    startDate: Date;
    endDate?: Date;
  };
  
  // For Bill Payment
  bills?: {
    billId: mongoose.Types.ObjectId;
    amountApplied: number;
  }[];
  
  status: 'Open' | 'Closed' | 'Void';
  createdAt: Date;
  updatedAt: Date;
}

const PaymentMadeSchema = new Schema({
  branchId: { type: Schema.Types.ObjectId, ref: 'BooksBranch' },
  projectId: { type: Schema.Types.ObjectId, ref: 'BooksProject' },
  reportingTagIds: [{ type: Schema.Types.ObjectId, ref: 'ReportingTag' }],
  currency: { type: String },
  exchangeRate: { type: Number },
  baseTotal: { type: Number },
  bankReleasedUnrealizedMinor: Number, baseCurrency: String, bankAmount: Number, bankCurrency: String, bankCharges: { type: Number, default: 0 }, withholdingAmount: { type: Number, default: 0 }, withholdingAccountId: String,
  postingTotalMinor: Number, postingFingerprint: String, requestId: String, requestFingerprint: String,
  settlementSnapshots: [{ _id: false, billId: String, nativeMinor: Number, carryingMinor: Number, bookingMinor: Number, rate: Number }],
  approvalAmount: Number, rejectionReason: String,
  approvalStatus: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Approved' }, createdBy: String,
    orgId: { type: Schema.Types.Mixed, index: true },
    companyId: { type: Schema.Types.Mixed, index: true },
  vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
  paymentType: { type: String, enum: ['Bill Payment', 'Vendor Advance'], required: true },
  paymentNumber: { type: String, required: true },
  amount: { type: Number, required: true },
  paymentDate: { type: Date, required: true },
  paymentMode: { type: String, required: true },
  paidThrough: { type: String, required: true },
  paidThroughAccountId: { type: Schema.Types.ObjectId, ref: 'ChartOfAccount' },
  managedBillSettlement: Boolean,
  settlementLedgerEntryId: { type: Schema.Types.ObjectId, ref: 'LedgerEntry' },
  reversal: {
    type: new Schema({
      reason: { type: String, required: true, maxlength: 500 },
      date: { type: Date, required: true },
      reversedBy: { type: String, required: true },
      reversedByName: String,
      ledgerEntryId: { type: Schema.Types.ObjectId, ref: 'LedgerEntry', required: true },
      journalId: { type: Schema.Types.ObjectId, ref: 'Journal', required: true }
    }, { _id: false }),
    default: undefined
  },
  referenceNumber: { type: String },
  disbursementStatus: { type: String, enum: ['Pending', 'Processed', 'Failed'], default: 'Pending' },
  remittanceAdviceSent: { type: Boolean, default: false },
  notes: { type: String },
  
  depositTo: { type: String },
  tds: {
    taxName: { type: String },
    rate: { type: Number },
    act: { type: String },
    section: { type: String },
    isHigherRate: { type: Boolean },
    startDate: { type: Date },
    endDate: { type: Date }
  },
  
  bills: [{
    billId: { type: Schema.Types.ObjectId, ref: 'BooksBill' },
    amountApplied: { type: Number }
  }],
  
  status: { type: String, enum: ['Open', 'Closed', 'Void'], default: 'Closed' }
}, { timestamps: true });

PaymentMadeSchema.index({ 'bills.billId': 1 });
PaymentMadeSchema.index({ orgId: 1, requestId: 1 }, { unique: true, partialFilterExpression: { requestId: { $type: 'string' } } });

const PaymentMadeModel = mongoose.models.PaymentMade || mongoose.model<IPaymentMade>('PaymentMade', PaymentMadeSchema, 'paymentsmade');
if (!mongoose.models.BooksPaymentMade) {
  try { mongoose.model('BooksPaymentMade', PaymentMadeSchema, 'paymentsmade'); } catch (e) {}
}
export default PaymentMadeModel;
