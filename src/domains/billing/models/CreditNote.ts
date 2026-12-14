import { sourceTaxPlugin } from '../../books/services/SourceTaxPlugin';
import mongoose, { Document, Schema } from 'mongoose';

export interface ICreditNote extends Document {
  currency?: string;
  exchangeRate?: number;
  baseTotal?: number;
  baseCurrency?: string;
  orgId?: string;
  customer: mongoose.Types.ObjectId;
  creditNoteNumber: string;
  referenceNumber?: string;
  invoiceId?: mongoose.Types.ObjectId;
  salesperson?: string;
  creditNoteDate: Date;
  status: 'Draft' | 'Open' | 'Closed' | 'Void';
  approvalStatus?: 'Draft' | 'Pending' | 'Approved' | 'Rejected';
  refunds?: { date: Date; amount: number; reference?: string; requestId?: string; requestHash?: string; ledgerId?: string; actor?: string; reversedAt?: Date; reversalReason?: string; reversedBy?: string; bankAmount?: number; baseAmount?: number; bankCurrency?: string; }[];
  reversal?: { date: Date; reason: string; actor: string; ledgerId: string; restoredAllocations?: unknown[] };
  appliedToInvoices?: { invoiceId: mongoose.Types.ObjectId; amountApplied: number; }[];
  
  items: {
    item: mongoose.Types.ObjectId;
    account?: string;
    description?: string;
    quantity: number;
    rate: number;
    amount: number;
  }[];
  
  subTotal: number;
  discountType: 'percent' | 'amount';
  discountValue: number;
  discount: number;
  adjustment: number;
  total: number;
  taxTotal?: number;
  
  notes?: string;
  terms?: string;
  attachments?: string[];
  createdBy: string;
  source?: 'books' | 'billing' | 'inventory' | 'pos' | 'system';
  accountingBackfillRevision?: number;
  managedCredit?: boolean;
  manualRequestId?: string;
  manualRequestHash?: string;
  settlementHistory?: { invoiceId: string; amount: number; action: string; date: Date; ledgerId?: string }[];
  allocationRequests?: { requestId: string; requestHash: string }[];
}

const CreditNoteSchema = new Schema<ICreditNote>({
  currency: { type: String },
  exchangeRate: { type: Number },
  baseTotal: { type: Number }, baseCurrency: String,
    orgId: { type: String },
  customer: { type: Schema.Types.ObjectId, ref: 'ClientAccount', required: true },
  creditNoteNumber: { type: String, required: true, /* unique removed for compound */ },
  referenceNumber: { type: String },
  invoiceId: { type: Schema.Types.ObjectId, ref: 'BooksInvoice' },
  salesperson: { type: String },
  creditNoteDate: { type: Date, required: true, default: Date.now },
  status: { 
    type: String, 
    enum: ['Draft', 'Open', 'Closed', 'Void'],
    default: 'Draft'
  },
  refunds: [{ date: { type: Date, required: true }, amount: { type: Number, required: true }, reference: { type: String }, requestId: String, requestHash: String, ledgerId: String, actor: String, reversedAt: Date, reversalReason: String, reversedBy: String, bankAmount: Number, baseAmount: Number, bankCurrency: String }],
  reversal: { type: Schema.Types.Mixed },
  approvalStatus: { type: String, enum: ['Draft', 'Pending', 'Approved', 'Rejected'] },
  appliedToInvoices: [{ invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' }, amountApplied: { type: Number, required: true } }],
  
  items: [{
    item: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    account: { type: String },
    description: { type: String },
    quantity: { type: Number, required: true, min: Number.EPSILON },
    rate: { type: Number, required: true },
    amount: { type: Number, required: true }
  }],
  
  subTotal: { type: Number, min: [0, 'Amount cannot be negative'], max: 100000000000000, set: (v: number) => Math.round(v * 100) / 100, required: true },
  discountType: { type: String, enum: ['percent', 'amount'], default: 'percent' },
  discountValue: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  adjustment: { type: Number, default: 0 },
  total: { type: Number, min: [0, 'Amount cannot be negative'], max: 100000000000000, set: (v: number) => Math.round(v * 100) / 100, required: true },
  taxTotal: { type: Number, min: 0 },
  
  notes: { type: String },
  terms: { type: String },
  attachments: [{ type: String }],
  source: { type: String, enum: ['books', 'billing', 'inventory', 'pos', 'system'], default: 'books', index: true },
  createdBy: { type: String, default: 'system' },
  managedCredit: Boolean, manualRequestId: String, manualRequestHash: String,
  settlementHistory: [{ invoiceId: String, amount: Number, action: String, date: Date, ledgerId: String }],
  allocationRequests: [{ _id: false, requestId: String, requestHash: String }],
  accountingBackfillRevision: { type: Number, select: false }
}, { timestamps: true, optimisticConcurrency: true });

CreditNoteSchema.plugin(sourceTaxPlugin, { kind: 'CreditNote' });

CreditNoteSchema.index({ orgId: 1, creditNoteNumber: 1 }, { unique: true });
CreditNoteSchema.index({ orgId: 1, manualRequestId: 1 }, { unique: true, partialFilterExpression: { manualRequestId: { $type: 'string' } } });
export default mongoose.model<ICreditNote>('CreditNote', CreditNoteSchema);
