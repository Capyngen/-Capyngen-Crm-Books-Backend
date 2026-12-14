import mongoose, { Schema, Document } from 'mongoose';

export interface ILedgerLine {
  nativeAmount?: number; nativeCurrency?: string; releasedBankUnrealizedMinor?: number;
  accountId: mongoose.Types.ObjectId | string;
  debit: number;
  credit: number;
  contactId?: mongoose.Types.ObjectId | string;
  branchId?: mongoose.Types.ObjectId | string;
  projectId?: mongoose.Types.ObjectId | string;
  reportingTagIds?: (mongoose.Types.ObjectId | string)[];
  description?: string;
  cashFlowActivityType?: 'Operating' | 'Investing' | 'Financing';
  cashFlowClassificationHistory?: { date: Date; actor: string; reason: string; previous?: string; activity: string }[];
}

export interface ILedgerEntry extends Document {
  sourceTaxEvidence?: any;
  orgId: string;
  transactionId: string; // The ID of the Invoice, Bill, Payment, etc.
  transactionType: 'TaxCashDeposit' | 'TaxCashAllocation' | 'TaxCashReversal' | 'BankCurrencyRevaluation' | 'BankCurrencyRevaluationReversal' | 'VendorAdvance' | 'VendorAdvanceApplication' | 'VendorAdvanceRefund' | 'VendorAdvanceReversal' | 'CreditNoteAllocation' | 'Invoice' | 'Bill' | 'BillReversal' | 'PurchaseReceipt' | 'PurchaseReceiptReturn' | 'BilledSupplierReturn' | 'TransferDispatch' | 'TransferReceipt' | 'Expense' | 'PaymentReceived' | 'PaymentReceivedReversal' | 'PaymentMade' | 'PaymentMadeReversal' | 'CreditNote' | 'CreditNoteReversal' | 'CreditNoteRefund' | 'CreditNoteRefundReversal' | 'VendorCredit' | 'VendorCreditRefund' | 'VendorCreditRefundReversal' | 'VendorCreditAllocation' | 'VendorCreditReversal' | 'ManualJournal' | 'InventoryAdjustment' | 'CurrencyAdjustment' | 'CurrencyAdjustmentReversal' | 'BankReconciliation' | 'BankReconciliationReversal' | 'BankTransfer' | 'BankTransferReversal' | 'BankOpeningBalance';
  date: Date;
  lines: ILedgerLine[];
  currency?: string;
  reversalOfId?: mongoose.Types.ObjectId;
  status: 'Posted' | 'Void';
  createdAt: Date;
}

const LedgerLineSchema = new Schema({
  nativeAmount: Number, nativeCurrency: String, releasedBankUnrealizedMinor: Number,
  accountId: { type: Schema.Types.Mixed, required: true },
  debit: { type: Number, default: 0 },
  credit: { type: Number, default: 0 },
  contactId: { type: Schema.Types.Mixed },
  branchId: { type: Schema.Types.ObjectId, ref: 'BooksBranch' },
  projectId: { type: Schema.Types.ObjectId, ref: 'BooksProject' },
  reportingTagIds: [{ type: Schema.Types.ObjectId, ref: 'ReportingTag' }],
  description: { type: String },
  cashFlowActivityType: { type: String, enum: ['Operating', 'Investing', 'Financing'] },
  cashFlowClassificationHistory: [{ _id: false, date: Date, actor: String, reason: String, previous: String, activity: String }]
});

const LedgerEntrySchema = new Schema({
  sourceTaxEvidence: { type: Schema.Types.Mixed, immutable: true },
  orgId: { type: String, required: true, index: true },
  transactionId: { type: String, required: true, index: true },
  transactionType: { type: String, required: true },
  date: { type: Date, required: true, index: true },
  lines: [LedgerLineSchema],
  currency: { type: String, default: 'INR' },
  reversalOfId: { type: Schema.Types.ObjectId, ref: 'LedgerEntry' },
  status: { type: String, enum: ['Posted', 'Void'], default: 'Posted' }
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } });

export default mongoose.model<ILedgerEntry>('LedgerEntry', LedgerEntrySchema);
