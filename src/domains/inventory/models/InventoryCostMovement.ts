import mongoose, { Schema } from 'mongoose';
const schema = new Schema({
  orgId: { type: String, required: true }, itemId: { type: Schema.Types.ObjectId, required: true },
  sourceKey: { type: String, required: true }, sourceId: { type: String, required: true }, sourceType: { type: String, required: true },
  date: { type: Date, required: true }, quantity: { type: Number, required: true }, valueMinor: { type: Number, required: true },
  currency: { type: String, required: true }, method: { type: String, required: true }, actorId: { type: String, required: true },
  allocations: [{ _id: false, layerId: { type: Schema.Types.ObjectId, required: true }, quantity: Number, valueMinor: Number }],
  reversedAt: Date,
  salesOrderId: String, batchNumber: String,
  returnedQuantity: { type: Number, default: 0 }, returnedValueMinor: { type: Number, default: 0 }, serialNumbers: [String],
  costAdjustments: [{ _id: false, landedCostId: String, valueMinor: Number, active: { type: Boolean, default: true } }]
}, { timestamps: true });
schema.index({ orgId: 1, itemId: 1, sourceKey: 1 }, { unique: true });
export default mongoose.model('InventoryCostMovement', schema);
