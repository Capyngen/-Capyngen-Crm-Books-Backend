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
  approvalStatus?: 'Pending' | 'ManagerApproved' | 'DirectorApproved' | 'Rejected';
  blanketDetails?: {
    maxAmount: number;
    validUntil: Date;
    amountUtilized: number;
  };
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
  status: 'Draft' | 'Issued' | 'Billed' | 'Cancelled';
  currency: string;
  createdBy?: string;
  source?: 'books' | 'billing' | 'inventory' | 'pos' | 'system';
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseOrderSchema = new Schema({
  // Enterprise PO Features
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
    amount: { type: Number, required: true }
  }],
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

const PurchaseOrderModel = mongoose.models.PurchaseOrder || mongoose.model<IPurchaseOrder>('PurchaseOrder', PurchaseOrderSchema, 'purchaseorders');
if (!mongoose.models.BooksPurchaseOrder) {
  try { mongoose.model('BooksPurchaseOrder', PurchaseOrderSchema, 'purchaseorders'); } catch (e) {}
}
export default PurchaseOrderModel;
