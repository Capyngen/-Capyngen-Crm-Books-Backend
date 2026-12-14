import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  orgId: { type: String, required: true },
  requestId: { type: String, required: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  reference: { type: String, required: true },
  normalizedReference: { type: String, required: true },
  date: { type: Date, required: true },
  currency: { type: String, required: true },
  amountMinor: { type: Number, required: true },
  evidenceReference: { type: String, required: true },
  status: { type: String, enum: ['Active', 'Voided'], default: 'Active' },
  createdBy: { type: String, required: true },
  reversal: { date: Date, actorId: String, reason: String },
}, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
schema.index({ orgId: 1, vendorId: 1, normalizedReference: 1 }, { unique: true });
export default mongoose.models.InventoryChargeSource || mongoose.model('InventoryChargeSource', schema);
