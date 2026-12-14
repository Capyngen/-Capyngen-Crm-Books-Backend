import { settleNativeBankLines } from '../../books/services/BankNativeSettlement';
import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import LedgerEntry from '../../books/models/LedgerEntry';
import { LedgerService } from '../../books/services/ledgerService';
import { validateTransactionLock } from '../../books/services/transactionLockService';
import Customer from '../models/Customer';
import { enqueueBillingWebhook } from './WebhookOutboxService';
import { CurrencyService } from '../../books/services/currencyService';
import { lockAccountingState } from '../../books/services/accountingState';
import { baseMinor, receiptAllocationSnapshot, verifyReceiptValuations } from './ReceiptSettlement';
import Invoice from '../models/Invoice';
import PaymentReceived, { type IPaymentReceived } from '../models/PaymentReceived';

export function manualReceiptError(message: string, statusCode = 409) {
  return Object.assign(new Error(message), { statusCode });
}

function minor(amount: unknown) {
  const rounded = Math.round(Number(amount) * 100);
  if (!Number.isSafeInteger(rounded) || Number(amount) < 0) throw manualReceiptError('Enter a valid non-negative amount', 400);
  return rounded;
}

function postingHash(currency: string, lines: { accountId: unknown; debit?: number; credit?: number; contactId?: unknown }[]) {
  return createHash('sha256').update(JSON.stringify({ currency, lines: lines.map(line => [String(line.accountId), minor(line.debit || 0), minor(line.credit || 0), String(line.contactId || '')]) })).digest('hex');
}

function allocations(input: unknown) {
  if (!Array.isArray(input) || input.length > 200) throw manualReceiptError('Enter valid invoice allocations', 400);
  const amounts = new Map<string, number>();
  for (const entry of input) {
    const id = entry?.invoice || entry?.invoiceId;
    if (!mongoose.isValidObjectId(id) || amounts.has(String(id))) throw manualReceiptError('Select each invoice once', 400);
    const amount = minor(entry.amountApplied ?? entry.amount);
    if (amount) amounts.set(String(id), amount);
  }
  return [...amounts].sort(([a], [b]) => a.localeCompare(b));
}

async function getSystemAccount(orgId: string, name: string, type: string, session: ClientSession) {
  const account = await ChartOfAccount.find({
    $or: [{ orgId }, { companyId: orgId }],
    accountName: name
  }).limit(2).session(session);
  if (account.length > 1) throw manualReceiptError('Resolve duplicate ' + name + ' accounts before posting');
  if (account.length) {
    if (account[0].status !== 'Active' || account[0].accountType !== type) throw manualReceiptError('Configure an active ' + name + ' account of type ' + type);
    return String(account[0]._id);
  }
  const id = new mongoose.Types.ObjectId(createHash('sha256').update(orgId + ':manual-receipt:' + name).digest('hex').slice(0, 24));
  const result = await ChartOfAccount.findOneAndUpdate({ _id: id, orgId }, {
    $setOnInsert: { orgId, accountName: name, accountType: type, isSystemAccount: true, status: 'Active' }
  }, { upsert: true, returnDocument: 'after', session });
  if (!result || result.status !== 'Active' || result.accountType !== type) throw manualReceiptError('Select an active account');
  return String(result._id);
}

const receiptAccountTypes = ['Bank', 'Cash', 'Bank Account', 'Cash Account', 'Cash and Bank'];
const defaultDepositAccounts = { 'Bank Account': 'Bank', 'Petty Cash': 'Cash', 'Undeposited Funds': 'Other Current Asset' };

export async function manualReceiptDepositOptions(orgId: string) {
  const accounts = await ChartOfAccount.find({
    $and: [{ $or: [{ orgId }, { companyId: orgId }] }, {
      $or: [{ accountType: { $in: receiptAccountTypes } }, { accountType: 'Other Current Asset', accountName: 'Undeposited Funds' }]
    }], status: 'Active'
  }).select('accountName').sort({ accountName: 1 }).lean();
  return [
    ...accounts.map(account => ({ value: String(account._id), label: account.accountName })),
    ...Object.keys(defaultDepositAccounts).filter(name => !accounts.some(account => account.accountName === name))
      .map(name => ({ value: name, label: name }))
  ];
}

export async function getDepositAccount(orgId: string, depositTo: unknown, session: ClientSession) {
  const defaultName = typeof depositTo === 'string' && depositTo ? depositTo : 'Bank Account';
  const defaultType = Object.hasOwn(defaultDepositAccounts, defaultName) ? defaultDepositAccounts[defaultName as keyof typeof defaultDepositAccounts] : undefined;
  if (defaultType) return getSystemAccount(orgId, defaultName, defaultType, session);
  const selected = String(depositTo ?? '');
  const selector = mongoose.isValidObjectId(selected) ? { _id: new mongoose.Types.ObjectId(selected) } : { accountName: selected };
  const account = await ChartOfAccount.findOne({
    ...selector, $or: [{ orgId }, { companyId: orgId }], status: 'Active',
    $and: [{ $or: [{ accountType: { $in: receiptAccountTypes } }, { accountType: 'Other Current Asset', accountName: 'Undeposited Funds' }] }]
  }).session(session);
  if (!account) throw manualReceiptError('Select an active cash or bank account');
  return String(account._id);
}

async function changeAllocatedInvoices(orgId: string, customer: string, entries: [string, number][],
  direction: 1 | -1, session: ClientSession, currency: string, baseCurrency: string) {
  const paid: { id: string; number: string; total: number; amount: number }[] = [];
  for (const [id, amount] of entries) {
    const invoice = await Invoice.findOne({ ...scopedIdFilter(id, orgId), customer }).session(session);
    if (!invoice || ['Draft', 'Pending Approval', 'Void'].includes(invoice.status)) {
      throw manualReceiptError('Choose an issued invoice for the same customer');
    }
    if ((invoice.currency || baseCurrency) !== currency) throw manualReceiptError('Use a matching foreign-currency settlement flow for this invoice');
    const total = minor(invoice.total);
    const next = minor(invoice.balanceDue ?? invoice.total) + direction * amount;
    if (next < 0 || next > total) throw manualReceiptError('The payment allocation does not reconcile to the invoice balance');
    invoice.balanceDue = next / 100;
    invoice.status = !next ? 'Paid' : next === total ? 'Open' : 'PartiallyPaid';
    await invoice.save({ session });
    if (!next && direction === -1) paid.push({ id, number: invoice.invoiceNumber, total: invoice.total, amount: amount / 100 });
  }
  return paid;
}

export async function recordManualReceipt(orgId: string, actor: string, input: Record<string, any>) {
  const customer = String(input.customer || input.customerId || '');
  if (!mongoose.isValidObjectId(customer)) throw manualReceiptError('Select a customer', 400);
  const amount = minor(input.amount);
  const applied = allocations(input.invoices ?? []);
  const used = applied.reduce((sum, [, value]) => sum + value, 0);
  const date = new Date(input.paymentDate || Date.now());
  if (!amount || used > amount || !Number.isFinite(+date) || typeof input.paymentMode !== 'string' || !input.paymentMode.trim()) {
    throw manualReceiptError('Enter a valid payment date, mode, and amount covering the invoice allocations', 400);
  }
  const tax = minor(input.taxAmount ?? 0);
  const charges = minor(input.bankCharges ?? 0);
  if ((input.taxDeducted !== undefined && typeof input.taxDeducted !== 'boolean') ||
      Boolean(input.taxDeducted) !== (tax > 0) || tax > used || tax + charges >= amount ||
      (tax && (typeof input.taxType !== 'string' || !input.taxType.trim() || input.taxType.length > 100))) {
    throw manualReceiptError('Withholding must be allocated to invoices and gross settlement must exceed withholding plus bank charges', 400);
  }
  const requestId = input.requestId;
  if (requestId !== undefined && (typeof requestId !== 'string' || !/^[\w-]{1,100}$/.test(requestId))) {
    throw manualReceiptError('Enter a valid payment request ID', 400);
  }
  const requestHash = requestId ? createHash('sha256').update(JSON.stringify({
    customer, amount, applied, tax, charges, taxType: input.taxType, currency: input.currency, exchangeRate: input.exchangeRate, paymentDate: input.paymentDate, paymentMode: input.paymentMode,
    depositTo: input.depositTo, referenceNumber: input.referenceNumber, notes: input.notes,
  })).digest('hex') : undefined;
  const findReplay = async (session?: ClientSession) => {
    const prior = requestId && await PaymentReceived.findOne({ orgId, manualRequestId: requestId }).session(session ?? null);
    if (!prior) return null;
    if (prior.manualRequestHash !== requestHash) throw manualReceiptError('This request ID already recorded a different payment');
    return { payment: prior, paid: [], newRecord: false };
  };
  try {
    return await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const prior = await findReplay(session);
      if (prior) return prior;
      if (!await Customer.exists(scopedIdFilter(customer, orgId)).session(session)) {
        throw manualReceiptError('The customer is unavailable in this workspace');
      }
      const id = new mongoose.Types.ObjectId();
      const number = typeof input.paymentNumber === 'string' && input.paymentNumber.trim() || 'PR-' + String(id).slice(-12).toUpperCase();
      await validateTransactionLock(orgId, 'Banking', date);
      const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
      const currency = String(input.currency || baseCurrency).trim().toUpperCase();
      const rate = currency === baseCurrency ? Number(input.exchangeRate ?? 1) : Number(input.exchangeRate);
      if (!/^[A-Z]{3}$/.test(currency) || !Number.isFinite(rate) || rate <= 0 || (currency === baseCurrency && rate !== 1)) {
        throw manualReceiptError('Select a currency and enter its positive settlement exchange rate', 400);
      }
      const depositTo = await getDepositAccount(orgId, input.depositTo, session);
      const bank = await ChartOfAccount.findById(depositTo).session(session);
      if (bank?.currency && ![baseCurrency, currency].includes(bank.currency)) throw manualReceiptError('Select a deposit account in the receipt or base currency');
      const receivable = await getSystemAccount(orgId, 'Accounts Receivable', 'Accounts Receivable', session);
      const snapshots = await receiptAllocationSnapshot(orgId, customer, applied, currency, baseCurrency, date, receivable, session);
      const baseTotal = baseMinor(amount, rate);
      const taxBase = baseMinor(tax, rate), chargesBase = baseMinor(charges, rate);
      const bankBase = baseTotal - taxBase - chargesBase;
      if (bankBase <= 0) throw manualReceiptError('The net bank deposit must be positive in the base currency');
      const lines: { nativeAmount?: number; nativeCurrency?: string; accountId: string; debit?: number; credit?: number; contactId?: string }[] = [
        { accountId: depositTo, debit: bankBase / 100, nativeAmount: bank?.currency === currency ? (amount - tax - charges) / 100 : bankBase / 100, nativeCurrency: bank?.currency || baseCurrency }
      ];
      if (taxBase) lines.push({ accountId: await getSystemAccount(orgId, 'Withholding Tax Receivable', 'Other Current Asset', session), debit: taxBase / 100, contactId: customer });
      if (chargesBase) lines.push({ accountId: await getSystemAccount(orgId, 'Bank Charges', 'Expense', session), debit: chargesBase / 100 });
      for (const snapshot of snapshots) lines.push({ accountId: snapshot.controlAccountId, credit: snapshot.carryingBase / 100, contactId: customer });
      const excessBase = baseMinor(amount - used, rate);
      if (excessBase) lines.push({ accountId: receivable, credit: excessBase / 100, contactId: customer });
      const carrying = snapshots.reduce((sum, snapshot) => sum + snapshot.carryingBase, 0) + excessBase;
      const unrealized = snapshots.reduce((sum, snapshot) => sum + snapshot.carryingBase - snapshot.bookingBase, 0);
      const settlementGain = baseTotal - carrying;
      if (settlementGain || unrealized) {
        const realizedAccount = await getSystemAccount(orgId, 'Realized Exchange Gain/Loss', 'Other Income', session);
        const realized = settlementGain + unrealized;
        if (realized) lines.push({ accountId: realizedAccount, debit: Math.max(-realized, 0) / 100, credit: Math.max(realized, 0) / 100 });
        if (unrealized) {
          const gains = await ChartOfAccount.find({ orgId, accountName: 'Unrealized Exchange Gain/Loss', status: 'Active', accountType: { $in: ['Other Income', 'Other Expense', 'Income', 'Expense'] } }).limit(2).session(session);
          if (gains.length !== 1) throw manualReceiptError('Reconcile the unrealized exchange account before settlement');
          lines.push({ accountId: String(gains[0]._id), debit: Math.max(unrealized, 0) / 100, credit: Math.max(-unrealized, 0) / 100 });
        }
      }
      const paid = await changeAllocatedInvoices(orgId, customer, applied, -1, session, currency, baseCurrency);
      await settleNativeBankLines(orgId, lines, date, session);
      const postedLines = lines.filter(line => line.debit || line.credit);
      const ledgerDebitTotal = postedLines.reduce((sum, line) => sum + minor(line.debit || 0), 0);
      const payment = await new PaymentReceived({
        _id: id, orgId, companyId: orgId, customer, paymentDate: date, paymentNumber: number, amount: amount / 100,
        currency, exchangeRate: rate, baseTotal: baseTotal / 100, baseCurrency, netDeposit: (amount - tax - charges) / 100,
        ledgerDebitTotal: ledgerDebitTotal / 100, settlementLedgerHash: postingHash(baseCurrency, postedLines),
        settlementVersion: 1, settlementAllocations: snapshots, taxDeducted: tax > 0, taxAmount: tax / 100, taxType: tax ? input.taxType.trim() : undefined, bankCharges: charges / 100,
        manualRequestId: requestId, manualRequestHash: requestHash,
        paymentMode: input.paymentMode, depositTo, referenceNumber: input.referenceNumber, notes: input.notes,
        amountUsed: used / 100, unusedAmount: (amount - used) / 100, amountInExcess: (amount - used) / 100,
        invoices: applied.map(([invoice, value]) => ({ invoice, amountApplied: value / 100 })),
        status: !used ? 'Unused' : amount === used ? 'Closed' : 'Partially Used',
        source: ['books', 'billing', 'inventory'].includes(input.source) ? input.source : 'books',
        createdBy: actor
      }).save({ session });
      await LedgerService.postTransaction(orgId, String(id), 'PaymentReceived', date, postedLines, { session, currency: baseCurrency });
      for (const invoice of paid) await enqueueBillingWebhook(orgId, 'invoice.paid', {
        customerId: customer, invoiceNumber: invoice.number, number: invoice.number, total: invoice.total,
        amount: invoice.amount, currency, status: 'Paid'
      }, { entityId: invoice.id, eventKey: String(id) + ':' + invoice.id, domain: 'billing', session });
      return { payment, paid, newRecord: true };
    });
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000 && error.keyPattern?.manualRequestId) {
      const prior = await findReplay();
      if (prior) return prior;
    }
    throw error;
  }
}

export async function reverseManualReceipt(orgId: string, id: string, actor: string, value: unknown) {
  const reason = typeof value === 'string' ? value.trim() : '';
  if (!reason || reason.length > 500) throw manualReceiptError('Enter a reversal reason of 1 to 500 characters', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const payment: IPaymentReceived | null = await PaymentReceived.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!payment) throw manualReceiptError('Payment receipt not found', 404);
    if (payment.status === 'Void' && payment.reversal) return payment;
    if (payment.amountRefunded || payment.status === 'Void' || (!payment.settlementVersion && Number(payment.exchangeRate || 1) !== 1)) {
      throw manualReceiptError('Reconcile the refunded or foreign currency receipt before reversal');
    }
    const original = await LedgerEntry.find({ orgId, transactionId: id, transactionType: 'PaymentReceived', status: 'Posted' })
      .limit(2).session(session);
    const entry = original[0];
    const expected = minor(payment.settlementVersion ? payment.ledgerDebitTotal : payment.amount);
    if (original.length !== 1 || (payment.settlementVersion && payment.settlementLedgerHash !== postingHash(entry.currency || '', entry.lines)) || entry.lines.reduce((total, line) => total + minor(line.debit), 0) !== expected ||
        entry.lines.reduce((total, line) => total + minor(line.credit), 0) !== expected) {
      throw manualReceiptError('Reconcile the original ledger posting before reversing this payment');
    }
    const entries = allocations(payment.invoices);
    if (entries.reduce((total, [, amount]) => total + amount, 0) !== minor(payment.amountUsed ?? 0)) {
      throw manualReceiptError('Reconcile the original invoice allocations before reversal');
    }
    const date = new Date();
    await validateTransactionLock(orgId, 'Banking', date);
    if (payment.settlementVersion) await verifyReceiptValuations(orgId, payment.settlementAllocations || [], session);
    const baseCurrency = payment.baseCurrency || entry.currency || await CurrencyService.getBaseCurrency(orgId);
    await changeAllocatedInvoices(orgId, String(payment.customer), entries, 1, session, payment.currency || baseCurrency, baseCurrency);
    const reversal = await LedgerService.postTransaction(orgId, id + '_REVERSAL', 'PaymentReceivedReversal', date,
      entry.lines.map(line => ({
        accountId: String(line.accountId), nativeAmount: line.nativeAmount !== undefined ? -line.nativeAmount : undefined, nativeCurrency: line.nativeCurrency, releasedBankUnrealizedMinor: line.releasedBankUnrealizedMinor !== undefined ? -line.releasedBankUnrealizedMinor : undefined, debit: line.credit, credit: line.debit,
        contactId: line.contactId ? String(line.contactId) : undefined,
        branchId: line.branchId?.toString(), projectId: line.projectId?.toString(),
        reportingTagIds: line.reportingTagIds?.map(String), description: reason
      })), { session, reversalOfId: entry._id, currency: entry.currency });
    payment.status = 'Void';
    payment.reversal = { reason, date, actor, ledgerId: reversal._id };
    await payment.save({ session });
    await enqueueBillingWebhook(orgId, 'payment.reversed', { customerId: String(payment.customer), paymentNumber: payment.paymentNumber,
      amount: payment.amount, currency: payment.currency || entry.currency, status: 'Void' }, { entityId: id, eventKey: id, domain: 'billing', session });
    return payment;
  });
}

export async function updateManualReceiptMetadata(orgId: string, id: string, input: Record<string, any>) {
  return mongoose.connection.transaction(async session => {
    const payment: IPaymentReceived | null = await PaymentReceived.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!payment) throw manualReceiptError('Payment receipt not found', 404);
    if (payment.status === 'Void') throw manualReceiptError('This payment has been reversed');
    const dateMatches = !input.paymentDate || (Number.isFinite(+new Date(input.paymentDate)) &&
      new Date(input.paymentDate).toISOString().slice(0, 10) === payment.paymentDate.toISOString().slice(0, 10));
    const accountMatches = !input.depositTo || String(input.depositTo) === String(payment.depositTo);
    const requestedCustomer = input.customer || input.customerId;
    const originalAllocations = JSON.stringify(allocations(payment.invoices));
    const financialChange = ['bankCharges', 'taxAmount', 'exchangeRate'].some(field => input[field] !== undefined &&
      Number(input[field]) !== Number(payment.get(field) ?? (field === 'exchangeRate' ? 1 : 0))) ||
      ['currency', 'baseCurrency', 'taxType'].some(field => input[field] !== undefined && input[field] !== payment.get(field)) ||
      (input.taxDeducted !== undefined && input.taxDeducted !== payment.taxDeducted);
    if (financialChange || !dateMatches || !accountMatches || (input.amount !== undefined && minor(input.amount) !== minor(payment.amount)) ||
        (requestedCustomer && String(requestedCustomer) !== String(payment.customer)) ||
        (input.paymentMode && input.paymentMode !== payment.paymentMode) ||
        (input.invoices !== undefined && JSON.stringify(allocations(input.invoices)) !== originalAllocations)) {
      throw manualReceiptError('Reverse and record a new payment to change its amount, deposit account, date, customer or allocation');
    }
    if (typeof input.notes === 'string') payment.notes = input.notes;
    if (typeof input.referenceNumber === 'string') payment.referenceNumber = input.referenceNumber;
    return payment.save({ session });
  });
}
