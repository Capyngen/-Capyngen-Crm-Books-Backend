import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  orgId: { type: String, required: true }, requestId: { type: String, required: true }, fingerprint: { type: String, required: true },
  rootLayerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'InventoryCostLayer' }],
  billId: { type: mongoose.Schema.Types.ObjectId, ref: 'BooksBill' }, clearingAccountId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChartOfAccount' },
  reversesLandedCostId: { type: mongoose.Schema.Types.ObjectId, ref: 'BooksLandedCost' }, reversesCorrectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryCostCorrection' },
  currency: { type: String, required: true }, amountMinor: { type: Number, required: true }, date: { type: Date, required: true }, reason: { type: String, required: true },
  targets: [{ _id: false, kind: String, id: String, recognitionId: String, amountMinor: Number, snapshot: String }],
  status: { type: String, enum: ['Draft', 'Applied'], default: 'Draft' }, createdBy: String, appliedBy: String, appliedAt: Date,
  postingId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedgerEntry' },
}, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
export default mongoose.models.InventoryCostCorrection || mongoose.model('InventoryCostCorrection', schema);
