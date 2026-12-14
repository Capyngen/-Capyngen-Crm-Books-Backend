import mongoose, { Document, Schema } from 'mongoose';

export interface ISalesOrderItem {
  item?: mongoose.Types.ObjectId;
  description?: string;
  quantity: number;
  rate: number;
  amount: number;
  taxRate?: number;
  taxAmount?: number;
  discountAmount?: number;
  quantityFulfilled?: number;
  isDropShip?: boolean;
}

export interface ISalesOrder extends Document {
  orgId?: string;
  companyId?: string;
  salesOrderNumber: string;
  customer: mongoose.Types.ObjectId;
  salesOrderDate: Date;
  expectedShipmentDate?: Date;
  status: 'Draft' | 'Open' | 'Confirmed' | 'Closed' | 'Cancelled' | 'Invoiced';
  approvalStatus?: 'Draft' | 'Pending' | 'Approved' | 'Rejected';
  rejectionReason?: string;
  referenceNumber?: string;
  items: ISalesOrderItem[];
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
  deliveryMethod?: string;
  paymentTerms?: string;
  attachments?: string[];
  
  notes?: string;
  terms?: string;
  createdBy: string;
  source?: 'books' | 'billing' | 'inventory' | 'pos' | 'crm' | 'system';
  crmClientId?: string;
  crmDealId?: string;
  // Enterprise Features
  fulfillmentStatus?: 'Unfulfilled' | 'PartiallyFulfilled' | 'Fulfilled';
  backorderOf?: mongoose.Types.ObjectId;
  returnRevision?: number;
  shipmentBillingRevision?: number;
}

const SalesOrderItemSchema = new Schema<ISalesOrderItem>({
  item: { type: Schema.Types.ObjectId, ref: 'Product', required: false },
  description: { type: String },
  quantity: { type: Number, required: true, default: 1 },
  rate: { type: Number, required: true, default: 0 },
  amount: { type: Number, required: true, default: 0 },
  taxRate: { type: Number, min: 0, max: 100 },
  taxAmount: { type: Number, min: 0 },
  discountAmount: { type: Number, min: 0 },
  quantityFulfilled: { type: Number, default: 0 },
  isDropShip: { type: Boolean, default: false }
});

const SalesOrderSchema = new Schema<ISalesOrder>({
  orgId: { type: String },
  companyId: { type: String },
  salesOrderNumber: { type: String, required: true },
  customer: { type: Schema.Types.ObjectId, ref: 'ClientAccount', required: true },
  salesOrderDate: { type: Date, required: true, default: Date.now },
  expectedShipmentDate: { type: Date },
  status: { 
    type: String, 
    enum: ['Draft', 'Open', 'Confirmed', 'Closed', 'Cancelled', 'Invoiced', 'Fulfilled'],
    default: 'Open'
  },
  approvalStatus: {
    type: String,
    enum: ['Draft', 'Pending', 'Approved', 'Rejected'],
    default: 'Approved'
  },
  rejectionReason: { type: String },
  referenceNumber: { type: String },
  items: [SalesOrderItemSchema],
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
  deliveryMethod: { type: String },
  paymentTerms: { type: String },
  attachments: [{ type: String }],

  notes: { type: String },
  terms: { type: String },
  createdBy: { type: String, default: 'system' },
  source: { type: String, enum: ['books', 'billing', 'inventory', 'pos', 'crm', 'system'], default: 'books', index: true },
  crmClientId: { type: String, index: true },
  crmDealId: { type: String, index: true },
  returnRevision: { type: Number, select: false },
  shipmentBillingRevision: { type: Number, select: false },
  fulfillmentStatus: { type: String, enum: ['Unfulfilled', 'PartiallyFulfilled', 'Fulfilled'], default: 'Unfulfilled' },
  backorderOf: { type: Schema.Types.ObjectId, ref: 'SalesOrder' }
}, { timestamps: true });

SalesOrderSchema.index({ orgId: 1, salesOrderNumber: 1 }, { unique: true });

export default mongoose.model<ISalesOrder>('SalesOrder', SalesOrderSchema);
