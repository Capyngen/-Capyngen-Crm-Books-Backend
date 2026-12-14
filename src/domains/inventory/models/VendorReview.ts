import mongoose, { Schema } from 'mongoose';

const VendorReviewSchema = new Schema({
  orgId: { type: String, required: true }, vendorId: { type: Schema.Types.ObjectId, required: true },
  requestId: { type: String, required: true }, actorId: { type: String, required: true },
  deliveryScore: { type: Number, min: 0, max: 5, required: true },
  qualityScore: { type: Number, min: 0, max: 5, required: true },
  priceScore: { type: Number, min: 0, max: 5, required: true },
  onTimeDeliveryRate: { type: Number, min: 0, max: 100 }, leadTimeDays: { type: Number, min: 0 },
  notes: { type: String, default: '' }
}, { timestamps: true });
VendorReviewSchema.index({ orgId: 1, vendorId: 1, requestId: 1 }, { unique: true });
export default mongoose.models.VendorReview || mongoose.model('VendorReview', VendorReviewSchema);
