import mongoose, { Schema, Document } from 'mongoose';

export interface IPurchaseOrderItem {
  itemId?: mongoose.Types.ObjectId;
  itemDetails?: string;
  account: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface IPurchaseOrder extends Document {
  // Enterprise PO Features
  poType?: 'Standard' | 'Blanket';
  approvalStatus?: 'Draft' | 'Pending' | 'Approved' | 'ManagerApproved' | 'DirectorApproved' | 'Rejected';
  blanketDetails?: {
    maxAmount: number;
    validUntil: Date;
    amountUtilized: number;
  };
  releases?: Array<{ requestId: string; amount: number; note: string; actorId: string; date: Date }>;
  orgId?: string;
  companyId?: string;
  vendorId: mongoose.Types.ObjectId;
  deliveryDestination: 'organization' | 'customer';
  customerId?: mongoose.Types.ObjectId;
  poNumber: string;
  referenceNumber?: string;
  orderDate: Date;
  deliveryDate?: Date;
  shipmentPreference?: string;
  paymentTerms?: string;
  lineItems: IPurchaseOrderItem[];
  
  subTotal: number;
  discount: number;
  discountType: 'amount' | 'percent';
  taxWithheldType: 'none' | 'TDS' | 'TCS';
  taxWithheldAmount: number;
  adjustment: number;
  totalAmount: number;

  notes?: string;
  terms?: string;
  status: 'Draft' | 'Issued' | 'Partially Received' | 'Received' | 'Billed' | 'Cancelled';
  currency: string;
  createdBy?: string;
  source?: 'books' | 'billing' | 'inventory' | 'pos' | 'system';
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseOrderSchema = new Schema({
  // Enterprise PO Features
  commercialVersion: { type: Number, default: 1 }, requestId: String, requestFingerprint: String,
  blanketParentId: { type: Schema.Types.ObjectId, ref: 'PurchaseOrder' }, parentReleaseRequestId: String,
  callOffFingerprint: String,
  approvalRevision: { type: Number, default: 0 },
  releases: [{ requestId: { type: String, required: true }, amount: { type: Number, required: true },
    callOffOrderId: { type: Schema.Types.ObjectId, ref: 'PurchaseOrder' }, cancelledAt: Date, cancellationReason: String, cancelledBy: String,
    note: { type: String, required: true }, actorId: { type: String, required: true }, date: { type: Date, required: true } }],
  poType: { type: String, enum: ['Standard', 'Blanket'], default: 'Standard' },
  approvalStatus: { type: String, enum: ['Draft', 'Pending', 'ManagerApproved', 'DirectorApproved', 'Approved', 'Rejected'], default: 'Draft' },
  blanketDetails: {
    maxAmount: { type: Number },
    validUntil: { type: Date },
    amountUtilized: { type: Number, default: 0 }
  },
    orgId: { type: Schema.Types.Mixed, index: true },
    companyId: { type: Schema.Types.Mixed, index: true },
  vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
  deliveryDestination: { type: String, enum: ['organization', 'customer'], default: 'organization' },
  customerId: { type: Schema.Types.ObjectId, ref: 'ClientAccount' },
  poNumber: { type: String, required: true },
  referenceNumber: { type: String },
  receiptRevision: { type: Number, default: 0 },
  billRevision: { type: Number, default: 0 },
  orderDate: { type: Date, required: true },
  deliveryDate: { type: Date },
  shipmentPreference: { type: String },
  paymentTerms: { type: String },
  lineItems: [{
    itemId: { type: Schema.Types.ObjectId, ref: 'Product' },
    itemDetails: { type: String },
    account: { type: String, required: true },
    quantity: { type: Number, required: true },
    rate: { type: Number, required: true },
    taxRate: { type: Number, default: 0 }, taxAmount: Number, netAmount: Number, discountAllocated: Number,
    amount: { type: Number, required: true }
  }],
  taxAmount: { type: Number, default: 0 },
  subTotal: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  discountType: { type: String, enum: ['amount', 'percent'], default: 'amount' },
  taxWithheldType: { type: String, enum: ['none', 'TDS', 'TCS'], default: 'none' },
  taxWithheldAmount: { type: Number, default: 0 },
  adjustment: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
  notes: { type: String },
  terms: { type: String },
  status: { 
    type: String, 
    enum: ['Draft', 'Issued', 'Partially Received', 'Received', 'Billed', 'Cancelled'],
    default: 'Issued'
  },
  currency: { type: String, default: 'INR' },
  createdBy: { type: String },
  source: { type: String, enum: ['books', 'billing', 'inventory', 'pos', 'system'], default: 'books', index: true }
}, { timestamps: true });

PurchaseOrderSchema.index({ orgId: 1, requestId: 1 }, { unique: true, partialFilterExpression: { requestId: { $type: 'string' } } });
PurchaseOrderSchema.index({ orgId: 1, blanketParentId: 1, parentReleaseRequestId: 1 }, { unique: true, partialFilterExpression: { blanketParentId: { $type: 'objectId' }, parentReleaseRequestId: { $type: 'string' } } });
const PurchaseOrderModel = mongoose.models.PurchaseOrder || mongoose.model<IPurchaseOrder>('PurchaseOrder', PurchaseOrderSchema, 'purchaseorders');
if (!mongoose.models.BooksPurchaseOrder) {
  try { mongoose.model('BooksPurchaseOrder', PurchaseOrderSchema, 'purchaseorders'); } catch (e) {}
}
export default PurchaseOrderModel;
