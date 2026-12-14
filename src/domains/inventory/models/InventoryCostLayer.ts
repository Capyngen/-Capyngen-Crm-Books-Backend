import mongoose, { Schema } from 'mongoose';

const schema = new Schema({
  orgId: { type: String, required: true }, itemId: { type: Schema.Types.ObjectId, required: true, ref: 'Product' },
  sourceKey: { type: String, required: true }, sourceType: { type: String, required: true }, sourceId: { type: String, required: true },
  date: { type: Date, required: true }, currency: { type: String, required: true },
  quantity: { type: Number, required: true }, remainingQty: { type: Number, required: true },
  originalValueMinor: { type: Number, required: true }, remainingValueMinor: { type: Number, required: true },
  custody: { type: String, enum: ['Storage', 'Transit', 'Quarantine'], default: 'Storage' },
  valuationCeilingMinor: Number,
  costAdjustments: [{ _id: false, correctionId: String, valueMinor: Number, kind: { type: String, enum: ['Valuation', 'SourceCost'], default: 'SourceCost' } }],
  returnAllocations: [{ _id: false, movementId: Schema.Types.ObjectId, quantity: Number, valueMinor: Number }],
  parentMovementId: { type: Schema.Types.ObjectId, ref: 'InventoryCostMovement' },
  warehouseId: String, batchNumber: String, expiryDate: Date, receiptLineId: String,
  revision: { type: Number, default: 0 }, actorId: { type: String, required: true }
}, { timestamps: true });
schema.index({ orgId: 1, itemId: 1, sourceKey: 1 }, { unique: true });
schema.index({ orgId: 1, itemId: 1, date: 1 });
export default mongoose.model('InventoryCostLayer', schema);
