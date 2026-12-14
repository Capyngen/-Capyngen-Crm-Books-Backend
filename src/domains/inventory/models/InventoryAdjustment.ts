import mongoose, { Schema, Document } from 'mongoose';

export interface IAdjustmentItem {
  item: mongoose.Types.ObjectId;
  warehouse?: mongoose.Types.ObjectId | string;
  currentStock?: number;
  quantityAdjusted: number;
  newStock?: number;
  unitCost?: number;
  valueAdjusted?: number;
}

export interface IInventoryAdjustment extends Document {
  companyId?: string;
  orgId?: string;
  warehouseId?: mongoose.Types.ObjectId;
  warehouseName?: string;
  mode: 'quantity' | 'value';
  referenceNumber?: string;
  date: Date;
  reason: string;
  description?: string;
  account: string;
  status: 'Draft' | 'Adjusted' | 'Cancelled';
  approvalStatus: 'Draft' | 'Pending' | 'Approved' | 'Rejected';
  totalValue?: number;
  items: IAdjustmentItem[];
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const InventoryAdjustmentSchema: Schema = new Schema({
  accountingStatus: String, booksPostingEnabled: Boolean, postingId: Schema.Types.ObjectId,
  requestId: String, requestFingerprint: String, revision: { type: Number, default: 0 },
  reversal: { date: Date, actorId: String, reason: String },
  companyId: { type: String, index: true },
  orgId: { type: String, index: true },
  warehouseId: { type: Schema.Types.ObjectId, ref: 'BooksWarehouse' },
  warehouseName: { type: String },
  mode: { type: String, enum: ['quantity', 'value'], default: 'quantity' },
  referenceNumber: { type: String, default: '' },
  date: { type: Date, required: true, default: Date.now },
  reason: { type: String, required: true },
  description: { type: String, default: '' },
  account: { type: String, required: true },
  status: { type: String, enum: ['Draft', 'Adjusted', 'Cancelled'], default: 'Adjusted' },
  approvalStatus: { type: String, enum: ['Draft', 'Pending', 'Approved', 'Rejected'], default: 'Approved' },
  totalValue: { type: Number, default: 0 },
  items: [{
    item: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    warehouse: { type: Schema.Types.ObjectId, ref: 'BooksWarehouse' },
    bin: String, batchNumber: String, serialNumbers: [String], expiryDate: String, manufacturingDate: String,
    costLayerId: Schema.Types.ObjectId, costMovementId: Schema.Types.ObjectId, costEvidence: String, costReviewed: Boolean, expectedValueMinor: Number, valueBefore: Number, quantityBefore: Number,
    currentStock: { type: Number, default: 0 },
    quantityAdjusted: { type: Number, required: true },
    newStock: { type: Number, default: 0 },
    unitCost: { type: Number, default: 0 },
    valueAdjusted: { type: Number, default: 0 }
  }],
  createdBy: { type: String }
}, { timestamps: true });

InventoryAdjustmentSchema.index({ orgId: 1, requestId: 1 }, { unique: true, partialFilterExpression: { requestId: { $type: 'string' } } });
InventoryAdjustmentSchema.index({ companyId: 1, referenceNumber: 1 });
InventoryAdjustmentSchema.index({ orgId: 1, referenceNumber: 1 });

export default mongoose.models.BooksInventoryAdjustment || mongoose.model<IInventoryAdjustment>('BooksInventoryAdjustment', InventoryAdjustmentSchema);
