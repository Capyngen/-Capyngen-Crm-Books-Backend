import mongoose, { Schema } from 'mongoose';
const schema = new Schema({
  orgId: { type: String, required: true }, invoiceId: { type: String, required: true }, shipmentId: { type: String, required: true },
  currency: { type: String, required: true }, valueMinor: { type: Number, required: true },
  status: { type: String, enum: ['Posted', 'Reversed'], default: 'Posted' },
  returns: [{ _id: false, layerId: Schema.Types.ObjectId, movementId: Schema.Types.ObjectId, quantity: Number, valueMinor: Number, active: { type: Boolean, default: true } }],
  costAdjustments: [{ _id: false, landedCostId: String, movementId: Schema.Types.ObjectId, valueMinor: Number, active: { type: Boolean, default: true } }],
  allocations: [{ _id: false, movementId: { type: Schema.Types.ObjectId, required: true }, itemId: { type: Schema.Types.ObjectId, required: true }, quantity: Number, valueMinor: Number }]
}, { timestamps: true });
schema.index({ orgId: 1, invoiceId: 1 }, { unique: true });
export default mongoose.model('InventoryCostRecognition', schema);
