import { sourceTaxPlugin } from '../../books/services/SourceTaxPlugin';
import mongoose, { Schema, Document } from 'mongoose';
import './Vendor';
import './Item';

export interface IBillItem {
  itemId?: mongoose.Types.ObjectId;
  purchaseReceiptId?: mongoose.Types.ObjectId;
  receiptLineId?: string;
  purchaseOrderLineId?: string;
  matchedAmountMinor?: number; matchedSourceMinor?: number;
  grnNumber?: string;
  poQuantity?: number;
  grnQuantity?: number;
  account: string;
  quantity: number;
  rate: number;
  discount: number;
  customerId?: mongoose.Types.ObjectId;
  amount: number;
}

export interface IBill extends Document {
  [key: string]: any;
  taxConfigurationId?: mongoose.Types.ObjectId | string;
  branchId?: mongoose.Types.ObjectId | string;
  projectId?: mongoose.Types.ObjectId | string;
  reportingTagIds?: (mongoose.Types.ObjectId | string)[];

  exchangeRate?: number;
  baseTotal?: number;
  orgId?: string;
  companyId?: string;
  balanceDue?: number;
  vendorId: mongoose.Types.ObjectId;
  billNumber: string;
  vendorInvoiceNumber?: string;
  matchedReceiptBill?: boolean;
  reversal?: {
    reason: string;
    date: Date;
    reversedBy: string;
    reversedByName?: string;
    ledgerEntryId: mongoose.Types.ObjectId;
    journalId: mongoose.Types.ObjectId;
  };
  orderNumber?: string;
  billDate: Date;
  dueDate?: Date;
  accountsPayable: string;
  subject?: string;
  lineItems: IBillItem[];
  
  subTotal: number;
  discount: number;
  discountType: 'amount' | 'percent';
  taxWithheldType: 'none' | 'TDS' | 'TCS';
  taxWithheldAmount: number;
  adjustment: number;
  totalAmount: number;

  notes?: string;
  status: 'Draft' | 'Pending Approval' | 'Open' | 'Partially Paid' | 'Paid' | 'Void';
  approvalStatus?: 'Draft' | 'Pending' | 'Approved' | 'Rejected';
  rejectionReason?: string;
  source?: 'books' | 'billing' | 'inventory' | 'pos' | 'system';
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BillSchema = new Schema({
  taxConfigurationId: { type: Schema.Types.ObjectId, ref: 'TaxConfiguration' },
  branchId: { type: Schema.Types.ObjectId, ref: 'BooksBranch' },
  projectId: { type: Schema.Types.ObjectId, ref: 'BooksProject' },
  reportingTagIds: [{ type: Schema.Types.ObjectId, ref: 'ReportingTag' }],
  currency: { type: String },
  exchangeRate: { type: Number },
  baseTotal: { type: Number },
    orgId: { type: Schema.Types.Mixed, index: true },
    companyId: { type: Schema.Types.Mixed, index: true },
    balanceDue: { type: Number },
  vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
  billNumber: { type: String, required: true },
  orderNumber: { type: String },
  purchaseOrderId: { type: Schema.Types.ObjectId, ref: 'BooksPurchaseOrder' },
  vendorInvoiceNumber: String,
  vendorInvoiceKey: String,
  accountingBackfillRevision: { type: Number, select: false },
  currencyRevision: { type: Number, select: false },
  matchedReceiptBill: Boolean,
  matchedPostingTotalMinor: Number, baseCurrency: String,
  settlementRevision: { type: Number, select: false },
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
  taxTotal: Number,
  billDate: { type: Date, required: true },
  dueDate: { type: Date },
  accountsPayable: { type: String, default: 'Accounts Payable' },
  subject: { type: String },
  
  lineItems: [{
    itemId: { type: Schema.Types.ObjectId, ref: 'Product' },
    purchaseReceiptId: Schema.Types.ObjectId,
    receiptLineId: String,
    purchaseOrderLineId: String,
    matchedAmountMinor: Number, matchedSourceMinor: Number,
    grnNumber: String,
    poQuantity: Number,
    grnQuantity: Number,
    account: { type: String, required: true },
    quantity: { type: Number, required: true },
    rate: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    customerId: { type: Schema.Types.ObjectId, ref: 'ClientAccount' },
    amount: { type: Number, required: true }
  }],
  
  subTotal: { type: Number, min: [0, 'Amount cannot be negative'], max: 100000000000000, set: (v: number) => Math.round(v * 100) / 100, required: true },
  discount: { type: Number, default: 0 },
  discountType: { type: String, enum: ['amount', 'percent'], default: 'amount' },
  taxWithheldType: { type: String, enum: ['none', 'TDS', 'TCS'], default: 'none' },
  taxWithheldAmount: { type: Number, min: [0, 'Amount cannot be negative'], max: 100000000000000, set: (v: number) => Math.round(v * 100) / 100, default: 0 },
  adjustment: { type: Number, default: 0 },
  totalAmount: { type: Number, min: [0, 'Amount cannot be negative'], max: 100000000000000, set: (v: number) => Math.round(v * 100) / 100, required: true },
  
  notes: { type: String },
  status: { 
    type: String, 
    enum: ['Draft', 'Pending Approval', 'Open', 'Partially Paid', 'Paid', 'Void'],
    default: 'Open'
  },
  approvalStatus: {
    type: String,
    enum: ['Draft', 'Pending', 'Approved', 'Rejected'],
    default: 'Approved'
  },
  rejectionReason: { type: String },
  createdBy: { type: String },
  source: { type: String, enum: ['books', 'billing', 'inventory', 'pos', 'system'], default: 'books', index: true }
}, { timestamps: true, optimisticConcurrency: true });

BillSchema.plugin(sourceTaxPlugin, { kind: 'Bill' });

BillSchema.index({ orgId: 1, billNumber: 1 }, { unique: true });
BillSchema.index({ orgId: 1, vendorId: 1, vendorInvoiceKey: 1 }, {
  unique: true,
  partialFilterExpression: { vendorInvoiceKey: { $type: 'string' } }
});
BillSchema.index({ orgId: 1, purchaseOrderId: 1, status: 1 });

BillSchema.pre('save', async function() {
  if (this.isNew && this.vendorId) {
    try {
      const Master = mongoose.models.BooksVendor || mongoose.models.Vendor || mongoose.model('BooksVendor');
      const record = await Master.findById(this.vendorId);
      if (record && (record as any).isActive === false) {
        throw new Error('Cannot create bill for a deactivated vendor');
      }
    } catch (err: any) {
      if (err.message?.includes('deactivated')) throw err;
    }
  }
});

const BillModel = mongoose.models.Bill || mongoose.model<IBill>('Bill', BillSchema, 'bills');
if (!mongoose.models.BooksBill) {
  try { mongoose.model('BooksBill', BillSchema, 'bills'); } catch (e) {}
}
export default BillModel;
