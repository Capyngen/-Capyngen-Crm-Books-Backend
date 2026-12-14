import mongoose, { Schema, Document } from 'mongoose';

export interface IBankStatementLine extends Document {
  orgId: string;
  bankAccountId: mongoose.Types.ObjectId;
  date: Date;
  description: string;
  payee?: string;
  reference?: string;
  amount: number; // Positive = Deposit, Negative = Withdrawal
  
  // Enterprise Reconciliation Fields
  reconciliationStatus: 'Unreconciled' | 'Reconciled' | 'Ignored';
  matchedTransactionId?: mongoose.Types.ObjectId;
  matchedTransactionModel?: 'Journal' | 'Expense' | 'PaymentMade' | 'LedgerEntry';
  matchedLedgerEntryId?: mongoose.Types.ObjectId;
  reconciliationKind?: 'Existing' | 'Categorized' | 'Split';
  matchAllocations?: { ledgerEntryId: mongoose.Types.ObjectId; amount: number }[];
  reconciliationRevision?: number;
  categorizedAccountId?: string;
  importRequestId?: string; importContentHash?: string; importLineKey?: string; bankTransactionId?: string;
  reconciliationHistory?: { action: string; date: Date; actor: string; ledgerEntryId: string; notes?: string }[];
  
  // Smart matching metadata (Not saved persistently if Unreconciled, but useful for caching)
  suggestedMatch?: {
    matchType: 'Rule' | 'AI' | 'Exact';
    confidence: number;
    ruleId?: mongoose.Types.ObjectId;
    accountId?: mongoose.Types.ObjectId; // suggested GL account
    transactionId?: mongoose.Types.ObjectId; // suggested existing transaction
    message?: string;
  };
}

const BankStatementLineSchema = new Schema({
  matchAllocations: [{ _id: false, ledgerEntryId: Schema.Types.ObjectId, amount: Number }],
  orgId: { type: String, required: true, index: true },
  bankAccountId: { type: Schema.Types.ObjectId, ref: 'BankAccount', required: true, index: true },
  date: { type: Date, required: true },
  description: { type: String, required: true },
  payee: { type: String },
  reference: { type: String },
  amount: { type: Number, required: true },
  
  reconciliationStatus: { type: String, enum: ['Unreconciled', 'Reconciled', 'Ignored'], default: 'Unreconciled', index: true },
  matchedTransactionId: { type: Schema.Types.ObjectId },
  matchedTransactionModel: { type: String, enum: ['Journal', 'Expense', 'PaymentMade', 'LedgerEntry'] },
  
  matchedLedgerEntryId: Schema.Types.ObjectId, reconciliationKind: { type: String, enum: ['Existing', 'Categorized', 'Split'] },
  reconciliationRevision: Number, categorizedAccountId: String, importRequestId: String, importContentHash: String, importLineKey: String, bankTransactionId: String,
  reconciliationHistory: [{ _id: false, action: String, date: Date, actor: String, ledgerEntryId: String, notes: String }],
  suggestedMatch: { type: Schema.Types.Mixed }
}, { timestamps: true });

BankStatementLineSchema.index({ orgId: 1, bankAccountId: 1, importLineKey: 1 }, { unique: true, partialFilterExpression: { importLineKey: { $type: 'string' } } });
BankStatementLineSchema.index({ orgId: 1, bankAccountId: 1, bankTransactionId: 1 }, { unique: true, partialFilterExpression: { bankTransactionId: { $type: 'string' } } });
BankStatementLineSchema.index({ orgId: 1, bankAccountId: 1, matchedLedgerEntryId: 1 }, { unique: true, partialFilterExpression: { matchedLedgerEntryId: { $type: 'objectId' }, reconciliationStatus: 'Reconciled' } });

export const BankStatementLine = mongoose.models.BankStatementLine || mongoose.model<IBankStatementLine>('BankStatementLine', BankStatementLineSchema);
