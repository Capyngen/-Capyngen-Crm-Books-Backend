import { LedgerService } from '../../books/services/ledgerService';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { creditBaseMinor } from '../../books/services/VendorCreditCurrency';
import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import CreditNote from '../models/CreditNote';
import Customer from '../models/Customer';
import Invoice from '../models/Invoice';
import Item from '../../inventory/models/Item';
import LedgerEntry from '../../books/models/LedgerEntry';
import { CurrencyService } from '../../books/services/currencyService';
import { PostingEngine } from '../../books/services/PostingEngine';
import { lockAccountingState } from '../../books/services/accountingState';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
const round = (amount: number) => Math.round(amount * 100) / 100;
const fields = ['sourceTaxInput', 'customer', 'creditNoteNumber', 'referenceNumber', 'invoiceId', 'salesperson', 'creditNoteDate', 'items',
  'discountType', 'discountValue', 'adjustment', 'taxTotal', 'notes', 'terms', 'attachments', 'currency', 'exchangeRate', 'source'];

export async function validateCustomerCredit(orgId: string, credit: any, session: ClientSession) {
  if (!mongoose.isValidObjectId(credit.customer) || !await Customer.exists(scopedIdFilter(String(credit.customer), orgId)).session(session)) throw fail('Select a customer in this workspace');
  if (!Number.isFinite(+new Date(credit.creditNoteDate))) throw fail('Enter a valid credit date');
  if (!Array.isArray(credit.items) || !credit.items.length || credit.items.length > 200) throw fail('Add between 1 and 200 credit lines');
  const ids: string[] = [];
  for (const line of credit.items) {
    if (!mongoose.isValidObjectId(line.item) || !Number.isFinite(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.rate) || line.rate < 0) throw fail('Select valid credit items, quantities and rates');
    line.amount = round(line.quantity * line.rate);
    ids.push(String(line.item));
  }
  if (await Item.countDocuments({ ...buildTenantFilter(orgId), _id: { $in: ids } }).session(session) !== new Set(ids).size) throw fail('Select credit items in this workspace');
  credit.subTotal = round(credit.items.reduce((sum: number, line: any) => sum + line.amount, 0));
  const value = Number(credit.discountValue || 0), tax = Number(credit.taxTotal || 0), adjustment = Number(credit.adjustment || 0);
  if (![value, tax, adjustment].every(Number.isFinite) || value < 0 || tax < 0 || !['percent', 'amount'].includes(credit.discountType || 'percent')) throw fail('Enter a valid credit discount, explicit tax and adjustment');
  credit.discount = round(credit.discountType === 'amount' ? value : credit.subTotal * value / 100);
  credit.total = round(credit.subTotal - credit.discount + tax + adjustment);
  if (credit.discount > credit.subTotal || credit.total < tax || !Number.isSafeInteger(Math.round(credit.total * 100))) throw fail('Reconcile the credit total, discount and tax');
  const base = await CurrencyService.getBaseCurrency(orgId);
  credit.currency = credit.currency || base;
  if (!/^[A-Z]{3}$/.test(credit.currency) || new Date(credit.creditNoteDate) > new Date()) throw fail('Enter the actual credit currency and a date on or before today');
  credit.exchangeRate = await CurrencyService.getExchangeRate(orgId, credit.currency, new Date(credit.creditNoteDate));
  credit.baseTotal = creditBaseMinor(Math.round(credit.total * 100), credit.exchangeRate) / 100;
  credit.set('baseCurrency', base);
  if (credit.invoiceId) {
    const invoice = await Invoice.findOneAndUpdate({ ...scopedIdFilter(String(credit.invoiceId), orgId), customer: credit.customer },
      { $inc: { currencyRevision: 1 } }, { session, returnDocument: 'after', timestamps: false });
    if (!invoice || ['Draft', 'Pending Approval', 'Void'].includes(invoice.status) || invoice.invoiceType === 'Proforma' || (invoice.currency || base) !== credit.currency) throw fail('Select an issued invoice for the same customer and currency');
    const cutoff = new Date(credit.creditNoteDate); cutoff.setUTCHours(23, 59, 59, 999);
    if (invoice.invoiceDate > cutoff) throw fail('The credit date cannot precede its invoice');
    const others = await CreditNote.find({ ...buildTenantFilter(orgId), invoiceId: invoice._id, _id: { $ne: credit._id }, status: { $ne: 'Void' }, approvalStatus: { $ne: 'Rejected' } }).session(session);
    if (Math.round((others.reduce((sum, row) => sum + row.total, 0) + credit.total) * 100) > Math.round(invoice.total * 100)) throw fail('Linked credits exceed the original invoice total');
    if (Math.round((others.reduce((sum, row) => sum + Number(row.taxTotal || 0), 0) + tax) * 100) > Math.round(Number(invoice.taxTotal || 0) * 100)) throw fail('Linked credit tax exceeds the original invoice tax');
  }
}

export async function postCustomerCredit(orgId: string, credit: any, session: ClientSession) {
  await lockAccountingState(orgId, session);
  const approvedBase = credit.baseTotal;
  await validateCustomerCredit(orgId, credit, session);
  if (credit.approvalStatus === 'Pending' && Math.round(approvedBase * 100) !== Math.round(credit.baseTotal * 100)) throw fail('Credit exchange value changed after submission; reject and review the original credit');
  if (credit.total <= 0) throw fail('Issue a positive credit amount');
  if (await LedgerEntry.exists({ orgId, transactionId: String(credit._id) }).session(session)) throw fail('This credit already has an accounting posting');
  const account = async (name: string, type: string) => {
    const found = await ChartOfAccount.find({ orgId, status: 'Active', $or: [{ systemAccountType: name }, { accountName: name, accountType: type }] }).session(session);
    if (found.length > 1) throw fail('Resolve ambiguous credit account mapping: ' + name);
    return String((found[0] || await new ChartOfAccount({ orgId, accountName: name, accountType: type, systemAccountType: name, status: 'Active', isSystemAccount: true }).save({ session }))._id);
  };
  let control = await account('Accounts Receivable', 'Accounts Receivable');
  if (credit.invoiceId) {
    const posting = await LedgerEntry.findOne({ orgId, transactionId: String(credit.invoiceId), transactionType: 'Invoice', status: 'Posted' }).session(session);
    const source = posting?.lines.filter(line => String(line.contactId) === String(credit.customer) && line.debit > 0);
    if (!source || source.length !== 1) throw fail('Reconcile the original invoice receivable ledger'); control = String(source[0].accountId);
  }
  const total = Math.round(credit.baseTotal * 100), tax = creditBaseMinor(Math.round(credit.taxTotal * 100), credit.exchangeRate);
  await LedgerService.postTransaction(orgId, String(credit._id), 'CreditNote', new Date(credit.creditNoteDate), [
    { accountId: await account('Sales Returns & Discounts', 'Expense'), debit: (total - tax) / 100 },
    { accountId: control, credit: total / 100, contactId: String(credit.customer) },
    ...(tax ? [{ accountId: await account('Output GST / Tax Payable', 'Other Current Liability'), debit: tax / 100 }] : [])
  ], { session, currency: credit.get('baseCurrency'), taxSource: credit });
  credit.status = 'Open'; credit.approvalStatus = 'Approved'; credit.set('managedCredit', true);
}

export async function saveCustomerCredit(orgId: string, id: string | undefined, input: any,
  context: { user: any; userId: string; userRole: any; roleId?: string }) {
  const requestId = !id ? input.requestId : undefined;
  if (requestId !== undefined && (typeof requestId !== 'string' || !/^[\w-]{1,100}$/.test(requestId))) throw fail('Enter a valid credit request ID');
  const requestHash = requestId ? createHash('sha256').update(JSON.stringify(Object.fromEntries([...fields, 'status'].map(field => [field, input[field]])))).digest('hex') : undefined;
  const { ApprovalWorkflowService } = await import('../../../core/services/ApprovalWorkflowService');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    if (requestId) {
      const prior = await CreditNote.findOne({ orgId, manualRequestId: requestId }).session(session);
      if (prior) { if (prior.manualRequestHash !== requestHash) throw fail('This request ID already recorded a different credit'); return prior; }
    }
    let credit = id ? await CreditNote.findOne(scopedIdFilter(id, orgId)).session(session) : null;
    if (id && !credit) throw fail('Credit note not found');
    if (credit && (credit.status !== 'Draft' || credit.approvalStatus === 'Pending')) throw fail('Resolve the posted credit or pending approval before recording a correction');
    if (!credit) {
      const documentId = new mongoose.Types.ObjectId();
      credit = new CreditNote({ _id: documentId, orgId, creditNoteNumber: 'CN-' + String(documentId).slice(-12).toUpperCase(), createdBy: context.userId, manualRequestId: requestId, manualRequestHash: requestHash });
    }
    credit.set(Object.fromEntries(fields.filter(field => Object.hasOwn(input, field)).map(field => [field, input[field]])));
    if (Object.hasOwn(input, 'creditNoteNumber') && !String(input.creditNoteNumber || '').trim()) throw fail('Enter a credit note number or omit it for automatic numbering');
    await validateCustomerCredit(orgId, credit, session);
    if (input.status === 'Draft' || (id && input.status === undefined)) {
      credit.status = 'Draft'; credit.approvalStatus = 'Draft';
    } else {
      const evaluation = await ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'credit_notes', Number(credit.baseTotal), context.user, context.userRole);
      if (evaluation.requiresApproval) { credit.status = 'Draft'; credit.approvalStatus = 'Pending'; }
      else await postCustomerCredit(orgId, credit, session);
    }
    await credit.save({ session });
    if (credit.approvalStatus === 'Pending') await ApprovalWorkflowService.submitForApproval({ orgId, module: 'credit_notes',
      documentId: String(credit._id), documentNumber: credit.creditNoteNumber, amount: credit.baseTotal,
      requestedBy: context.userId, requestedByName: context.user?.name || context.user?.email, creatorRoleId: context.roleId }, session);
    return credit;
  });
}
