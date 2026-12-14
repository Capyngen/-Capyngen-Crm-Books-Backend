import mongoose, { Schema, Document } from 'mongoose';

export interface ICurrencyAdjustment extends Document {
  orgId: string;
  adjustmentDate: Date;
  adjustedCurrency: string;
  newExchangeRate: number;
  totalGainOrLoss: number;
  details: {
    transactionId: string;
    transactionType: string;
    foreignBalance: number;
    oldBaseValue: number;
    newBaseValue: number;
    gainOrLoss: number;
  }[];
}

const CurrencyAdjustmentSchema = new Schema({
  orgId: { type: String, required: true },
  adjustmentDate: { type: Date, required: true },
  adjustedCurrency: { type: String, required: true },
  baseCurrency: String,
  newExchangeRate: { type: Number, required: true },
  totalGainOrLoss: { type: Number, required: true },
  status: { type: String, enum: ['Posted', 'Reversed'], default: 'Posted' },
  reversedAt: Date, reversedBy: String, reversalReason: String, reversalLedgerId: Schema.Types.ObjectId,
  notes: { type: String, maxlength: 500 },
  details: [{
    transactionId: { type: String, required: true },
    transactionType: { type: String, required: true },
    sourceUpdatedAt: Date,
    foreignBalance: { type: Number, required: true },
    oldBaseValue: { type: Number, required: true },
    newBaseValue: { type: Number, required: true },
    gainOrLoss: { type: Number, required: true }
  }]
}, { timestamps: true });

export default mongoose.models.CurrencyAdjustment || mongoose.model<ICurrencyAdjustment>('CurrencyAdjustment', CurrencyAdjustmentSchema);
