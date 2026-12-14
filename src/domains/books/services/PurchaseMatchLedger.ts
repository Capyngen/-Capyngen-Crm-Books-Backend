import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { ChartOfAccount } from '../models/ChartOfAccount';
import Journal from '../models/Journal';
import { LedgerService } from './ledgerService';
import { TransactionLockError } from './transactionLockService';

const accounts = {
  inventory: ['Stock Asset', 'Inventory Asset'],
  grni: ['Other Current Liability', 'Goods Received Not Invoiced'],
  transit: ['Stock Asset', 'Inventory In-Transit'],
  supplierReturns: ['Other Current Asset', 'Supplier Returns Clearing'],
  payable: ['Accounts Payable', 'Accounts Payable'],
  inputTax: ['Other Current Asset', 'Input GST / Recoverable Tax'],
  returnsVariance: ['Expense', 'Supplier Return Carrying Cost Difference'],
  purchaseFx: ['Expense', 'Purchase Exchange Difference'],
  withholding: ['Other Current Liability', 'Supplier Withholding Payable'],
  collectedTax: ['Other Current Asset', 'Supplier Tax Collected at Source'],
} as const;

type AccountKey = keyof typeof accounts;
type PostingLine = { account: AccountKey; accountId?: string; debit?: number; credit?: number; contactId?: string };

async function getAccount(orgId: string, key: AccountKey, session: mongoose.ClientSession) {
  const [accountType, accountName] = accounts[key];
  const account = await ChartOfAccount.findOne({
    orgId,
    status: 'Active',
    $or: [
      { systemAccountType: accountName },
      { accountName, accountType },
      ...(key === 'payable' ? [{ accountType }] : [])
    ]
  }).session(session);
  if (account) return String(account._id);

  const id = new mongoose.Types.ObjectId(createHash('sha256').update(orgId + ':' + accountName).digest('hex').slice(0, 24));
  const created = await ChartOfAccount.findOneAndUpdate({ _id: id, orgId }, {
    $setOnInsert: { accountName, accountType, systemAccountType: accountName, status: 'Active', isSystemAccount: true }
  }, { session, upsert: true, returnDocument: 'after' });
  if (!created || created.status !== 'Active') throw new Error(accountName + ' is inactive');
  return String(created._id);
}

export function purchaseAmountMinor(amount: number) {
  const minor = Math.round((amount + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(minor) || minor < 0) throw new Error('Invalid purchase amount');
  return minor;
}

export function supportsReceiptAccounting(po: {
  currency?: string; poType?: string; discount?: number; taxWithheldAmount?: number; adjustment?: number;
  lineItems?: { quantity: number; rate: number; amount: number }[];
}, baseCurrency: string) {
  return typeof po.currency === 'string' && /^[A-Z]{3}$/.test(po.currency) && /^[A-Z]{3}$/.test(baseCurrency) && po.poType !== 'Blanket' &&
    (po.lineItems || []).every(line => Number.isFinite(line.amount) && line.rate >= 0 &&
      Math.abs(line.amount - line.rate * line.quantity) < 0.005001);
}

export async function postPurchaseMatch(
  orgId: string,
  entry: { taxSource?: mongoose.Document; id: string; number: string; type: 'PurchaseReceipt' | 'PurchaseReceiptReturn' | 'Bill' | 'TransferDispatch' | 'TransferReceipt' | 'BilledSupplierReturn' | 'VendorCredit'; date: Date; lines: PostingLine[] },
  session: mongoose.ClientSession
) {
  const lines = [];
  for (const line of entry.lines) {
    if (!line.debit && !line.credit) continue;
    lines.push({
      accountId: line.accountId || await getAccount(orgId, line.account, session),
      debit: (line.debit || 0) / 100,
      credit: (line.credit || 0) / 100,
      contactId: line.contactId
    });
  }
  if (!lines.length) return;
  try {
    await LedgerService.postTransaction(orgId, entry.id, entry.type, entry.date, lines, { session, taxSource: entry.taxSource });
  } catch (error) {
    if (error instanceof TransactionLockError) throw Object.assign(error, { statusCode: 409 });
    throw error;
  }
  const total = lines.reduce((sum, line) => sum + purchaseAmountMinor(line.debit), 0) / 100;
  await new Journal({
    orgId, date: entry.date, journalNumber: 'JRN-' + entry.type + '-' + entry.id,
    referenceNumber: entry.number, notes: 'Posted for ' + entry.number, reportingMethod: 'accrual',
    lineItems: lines.map(line => ({
      account: line.accountId, debits: line.debit, credits: line.credit, contact: line.contactId
    })),
    subTotal: total, total, status: 'Published'
  }).save({ session });
}
