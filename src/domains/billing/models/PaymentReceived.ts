import mongoose, { Document, Schema } from 'mongoose';

export interface IPaymentReceived extends Document {
  branchId?: mongoose.Types.ObjectId | string;
  projectId?: mongoose.Types.ObjectId | string;
  reportingTagIds?: (mongoose.Types.ObjectId | string)[];
  currency?: string;
  exchangeRate?: number;
  baseTotal?: number;
  baseCurrency?: string;
  netDeposit?: number;
  settlementVersion?: number;
  ledgerDebitTotal?: number;
  settlementLedgerHash?: string;
  settlementAllocations?: import('../services/ReceiptSettlement').ReceiptAllocationSnapshot[];
  orgId?: string;
  companyId?: string;
  customer: mongoose.Types.ObjectId;
  amount: number;
  manualRequestId?: string;
  manualRequestHash?: string;
  accountingBackfillRevision?: number;
  unusedAmount?: number;
  bankCharges?: number;
  paymentDate: Date;
  paymentNumber: string;
  paymentMode: string;
  depositTo?: string;
  referenceNumber?: string;
  taxDeducted: boolean;
  taxType?: string;
  taxAmount?: number;
  
  invoices: {
    invoice: mongoose.Types.ObjectId;
    amountApplied: number;
  }[];
  
  amountUsed: number;
  amountRefunded: number;
  amountInExcess: number;
  
  notes?: string;
  attachments?: string[];
  sendThankYouNote: boolean;
  
  status: 'Unused' | 'Partially Used' | 'Closed' | 'Void';
  reversal?: { reason: string; date: Date; actor: string; ledgerId: mongoose.Types.ObjectId };
  createdBy: string;
  source?: 'books' | 'billing' | 'inventory' | 'pos' | 'system';
}

const PaymentReceivedSchema = new Schema<IPaymentReceived>({
  branchId: { type: Schema.Types.ObjectId, ref: 'BooksBranch' },
  projectId: { type: Schema.Types.ObjectId, ref: 'BooksProject' },
  reportingTagIds: [{ type: Schema.Types.ObjectId, ref: 'ReportingTag' }],
  currency: { type: String },
  exchangeRate: { type: Number },
  baseTotal: { type: Number }, baseCurrency: String, netDeposit: Number, settlementVersion: Number, ledgerDebitTotal: Number, settlementLedgerHash: String,
  settlementAllocations: [{ _id: false, invoiceId: String, adjustmentId: String, controlAccountId: String, carryingBase: Number, bookingBase: Number, currency: String }],
  orgId: { type: Schema.Types.Mixed, index: true },
  manualRequestId: String, manualRequestHash: String,
  accountingBackfillRevision: { type: Number, select: false },
  companyId: { type: Schema.Types.Mixed, index: true },
  customer: { type: Schema.Types.ObjectId, ref: 'ClientAccount', required: true },
  amount: { type: Number, min: [0, 'Amount cannot be negative'], max: 100000000000000, set: (v: number) => Math.round(v * 100) / 100, required: true },
  unusedAmount: { type: Number, default: 0, min: [0, 'Amount cannot be negative'], max: 100000000000000, set: (v: number) => Math.round(v * 100) / 100 },
  bankCharges: { type: Number, default: 0 },
  paymentDate: { type: Date, required: true, default: Date.now },
  paymentNumber: { type: String, required: true, /* unique removed for compound */ },
  paymentMode: { type: String, required: true },
  depositTo: { type: String },
  referenceNumber: { type: String },
  
  taxDeducted: { type: Boolean, default: false },
  taxType: { type: String },
  taxAmount: { type: Number, default: 0 },
  
  invoices: [{
    invoice: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    amountApplied: { type: Number, required: true }
  }],
  
  amountUsed: { type: Number, default: 0 },
  amountRefunded: { type: Number, default: 0 },
  amountInExcess: { type: Number, default: 0 },
  
  notes: { type: String },
  attachments: [{ type: String }],
  sendThankYouNote: { type: Boolean, default: false },
  
  status: { 
    type: String, 
    enum: ['Unused', 'Partially Used', 'Closed', 'Void'],
    default: 'Unused'
  },
  reversal: new Schema({ reason: String, date: Date, actor: String, ledgerId: Schema.Types.ObjectId }, { _id: false }),
  source: { type: String, enum: ['books', 'billing', 'inventory', 'pos', 'system'], default: 'books', index: true },
  createdBy: { type: String, default: 'system' }
}, { timestamps: true, optimisticConcurrency: true });

PaymentReceivedSchema.index({ orgId: 1, manualRequestId: 1 }, {
  unique: true, partialFilterExpression: { manualRequestId: { $type: 'string' } }
});
PaymentReceivedSchema.index({ orgId: 1, 'invoices.invoice': 1 });

export default mongoose.models.PaymentReceived || mongoose.model<IPaymentReceived>('PaymentReceived', PaymentReceivedSchema, 'paymentsreceived');
