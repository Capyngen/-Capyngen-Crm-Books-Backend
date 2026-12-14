import mongoose, { Document, Schema } from 'mongoose';
import { IInvoiceItem } from './Invoice'; // Reuse item structure

export interface IRecurringInvoice extends Document {
  currency?: string; sourceTaxInput?: any;
  orgId?: string;
  companyId?: any;
  profileName: string;
  customer: mongoose.Types.ObjectId;
  repeatEvery: string; // e.g., "1 month", "2 weeks", "1 year"
  startsOn: Date;
  endsOn?: Date;
  neverExpires: boolean;
  paymentTerms?: string;
  status: 'Active' | 'Paused' | 'Stopped' | 'Draft';
  activatedAt?: Date;
  nextRunAt?: Date;
  billingCycle?: number;
  renewalRetryAfter?: Date;
  
  items: IInvoiceItem[];
  subTotal: number;
  discountType?: 'amount' | 'percent';
  discountValue?: number;
  discount?: number;
  taxWithheldType?: 'TDS' | 'TCS' | 'none';
  taxWithheldAmount?: number;
  adjustment?: number;
  taxTotal?: number;
  total: number;
  
  salesperson?: string;
  projectName?: string;
  projectDetails?: any;
  subject?: string;
  attachments?: string[];
  
  notes?: string;
  terms?: string;
  createdBy: string;
  source?: 'books' | 'billing' | 'inventory' | 'pos' | 'crm' | 'system';
  crmClientId?: string;
  crmDealId?: string;
}

const RecurringInvoiceItemSchema = new Schema({
  item: { type: Schema.Types.ObjectId, ref: 'Product', required: false },
  description: { type: String },
  quantity: { type: Number, required: true, default: 1 },
  rate: { type: Number, required: true, default: 0 },
  amount: { type: Number, required: true, default: 0 }
});

const RecurringInvoiceSchema = new Schema<IRecurringInvoice>({
  currency: String, sourceTaxInput: Schema.Types.Mixed,
  orgId: { type: String },
  companyId: { type: Schema.Types.Mixed },
  profileName: { type: String, required: true },
  customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
  repeatEvery: { type: String, required: true, default: '1 month' },
  startsOn: { type: Date, required: true, default: Date.now },
  endsOn: { type: Date },
  neverExpires: { type: Boolean, default: false },
  paymentTerms: { type: String },
  status: { 
    type: String, 
    enum: ['Active', 'Paused', 'Stopped', 'Draft'],
    default: 'Draft'
  },
  activatedAt: Date,
  nextRunAt: Date,
  billingCycle: { type: Number, min: 0 },
  renewalRetryAfter: Date,
  
  items: [RecurringInvoiceItemSchema],
  subTotal: { type: Number, required: true, default: 0 },
  discountType: { type: String, enum: ['amount', 'percent'], default: 'amount' },
  discountValue: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  taxWithheldType: { type: String, enum: ['TDS', 'TCS', 'none'], default: 'none' },
  taxWithheldAmount: { type: Number, default: 0 },
  adjustment: { type: Number, default: 0 },
  taxTotal: { type: Number, default: 0 },
  total: { type: Number, required: true, default: 0 },
  
  salesperson: { type: String },
  projectName: { type: String },
  projectDetails: { type: Schema.Types.Mixed },
  subject: { type: String },
  attachments: [{ type: String }],
  
  notes: { type: String },
  terms: { type: String },
  createdBy: { type: String, default: 'system' },
  source: { type: String, enum: ['books', 'billing', 'inventory', 'pos', 'crm', 'system'], default: 'billing', index: true },
  crmClientId: { type: String, index: true },
  crmDealId: { type: String, index: true }
}, { timestamps: true, strict: false });

const RecurringInvoiceModel = mongoose.models.RecurringInvoice || mongoose.model<IRecurringInvoice>('RecurringInvoice', RecurringInvoiceSchema, 'recurringinvoices');
export default RecurringInvoiceModel;
