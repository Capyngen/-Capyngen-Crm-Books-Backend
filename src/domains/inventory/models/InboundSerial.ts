import mongoose, { Schema } from 'mongoose';

const inboundSerialSchema = new Schema({
  orgId: { type: String, required: true },
  itemId: { type: String, required: true },
  serialKey: { type: String, required: true },
  serialNo: { type: String, required: true },
  purchaseReceiveId: { type: String, required: true },
  receiptLineId: { type: String, required: true },
  status: { type: String, enum: ['Pending Inspection', 'Accepted', 'Rejected', 'Stored'], required: true }
}, { timestamps: true });

inboundSerialSchema.index({ orgId: 1, itemId: 1, serialKey: 1 }, { unique: true });
inboundSerialSchema.index({ orgId: 1, purchaseReceiveId: 1, receiptLineId: 1 });

export default mongoose.model('InboundSerial', inboundSerialSchema);
