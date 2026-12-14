import mongoose from 'mongoose';
import { calculateSourceTax, taxMoney } from './SourceTaxCalculation';
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
const financialFields = ['items', 'lineItems', 'subTotal', 'discount', 'taxTotal', 'total', 'totalAmount', 'adjustment', 'currency', 'invoiceDate', 'billDate', 'creditDate', 'creditNoteDate', 'customer', 'vendorId', 'branchId', 'taxWithheldType', 'taxWithheldAmount'];
export async function applySourceTax(doc: any, kind: string, session?: mongoose.ClientSession) {
  const input = doc.get ? doc.get('sourceTaxInput') : doc.sourceTaxInput;
  if (!input) return null;
  const sourceLines = doc.items || doc.lineItems || [];
  if (!Array.isArray(input.lines) || input.lines.length !== sourceLines.length) throw fail('Tax selections changed with source lines; review the complete tax preview again');
  const contextBranch = input.context?.branchId;
  if (contextBranch && doc.branchId && String(doc.branchId) !== contextBranch) throw fail('Tax registration branch differs from the actual source branch');
  if (contextBranch && !doc.branchId && doc.set) doc.set('branchId', contextBranch);
  const result = await calculateSourceTax(String(doc.orgId || doc.companyId), kind, {
    ...input, currency: doc.currency, date: doc.invoiceDate || doc.billDate || doc.creditDate || doc.creditNoteDate,
    partyId: String(doc.customer?._id || doc.customer || doc.vendorId?._id || doc.vendorId), branchId: doc.branchId ? String(doc.branchId) : contextBranch,
    discount: doc.discount ?? 0,
    lines: sourceLines.map((line: any, index: number) => {
      const selection = input.lines[index], itemId = String(line.item?._id || line.item || line.itemId?._id || line.itemId || '');
      if (String(selection.itemId || '') !== itemId) throw fail('Tax selection no longer matches the source item order');
      if (typeof line.quantity !== 'number' || !Number.isFinite(line.quantity) || line.quantity <= 0 || typeof line.rate !== 'number' || !Number.isFinite(line.rate) || line.rate < 0) throw fail('Enter actual positive source quantities and nonnegative unit rates');
      const gross = Math.round(line.quantity * line.rate * 100), lineDiscount = kind === 'VendorCredit' ? taxMoney(line.discountAmount ?? 0, 'line discount') : 0;
      const actualAmount = taxMoney(line.amount, 'line amount');
      const matchedReceipt = kind === 'Bill' && doc.matchedReceiptBill === true && line.receiptLineId && Number.isSafeInteger(line.matchedSourceMinor) && line.matchedSourceMinor === actualAmount;
      const returnedReceipt = kind === 'VendorCredit' && doc.supplierReturnId && doc.billId && doc.managedSettlement === true && Array.isArray(doc.returnedBillLines)
        && doc.returnedBillLines.every((entry: any) => Number.isSafeInteger(entry.netMinor) && entry.netMinor >= 0)
        && doc.returnedBillLines.reduce((sum: number, entry: any) => sum + entry.netMinor, 0) === taxMoney(doc.subTotal, 'returned source subtotal');
      if (!matchedReceipt && !returnedReceipt && (!Number.isSafeInteger(gross) || lineDiscount > gross || actualAmount !== gross - lineDiscount)) throw fail('Source line amount must reconcile to actual quantity, rate and explicit line discount');
      return { amount: line.amount, itemId, sourceLineId: line._id ? String(line._id) : null, hsnSac: selection.hsnSac, taxMasterId: selection.taxMasterId };
    })
  }, session);
  if (taxMoney(doc.subTotal, 'source subtotal') !== result.subtotalMinor || taxMoney(doc.taxTotal, 'source tax total') !== result.chargedTaxMinor) throw fail('Source subtotal/tax changed; use the server tax preview before saving');
  const adjustment = doc.adjustment ?? 0;
  if (typeof adjustment !== 'number' || !Number.isFinite(adjustment) || !Number.isSafeInteger(Math.round(adjustment * 100)) || Math.abs(adjustment * 100 - Math.round(adjustment * 100)) > 1e-6) throw fail('Enter an actual two-decimal financial adjustment');
  const withheld = doc.taxWithheldAmount ?? 0, withheldMinor = taxMoney(withheld, 'withholding amount');
  const total = result.subtotalMinor - result.discountMinor + result.chargedTaxMinor + Math.round(adjustment * 100)
    + (doc.taxWithheldType === 'TCS' ? withheldMinor : doc.taxWithheldType === 'TDS' ? -withheldMinor : 0);
  if (taxMoney(doc.total ?? doc.totalAmount, 'source total') !== total) throw fail('Reconcile tax, discount, adjustment, withholding and source total with the tax preview');
  if (doc.set) { doc.$locals.generatedTaxSelection = true; doc.set('sourceTaxSelection', result); } else doc.sourceTaxSelection = result;
  return result;
}
export function sourceTaxPlugin(schema: mongoose.Schema, options: { kind: string }) {
  schema.add({ sourceTaxInput: mongoose.Schema.Types.Mixed, sourceTaxSelection: mongoose.Schema.Types.Mixed });
  if (!schema.path('branchId')) schema.add({ branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BooksBranch' } });
  schema.pre('validate', async function () {
    const doc: any = this, changed = doc.isNew || doc.isModified('sourceTaxInput') || financialFields.some(field => doc.isModified(field));
    if (doc.get('sourceTaxInput') && typeof doc.get('sourceTaxInput') !== 'object') throw fail('Provide actual structured source tax selections');
    if (doc.isModified('sourceTaxSelection') && !doc.$locals.generatedTaxSelection) doc.set('sourceTaxSelection', undefined);
    if (!changed) return;
    if (!doc.isNew && (doc.get('sourceTaxInput') || doc.isModified('sourceTaxInput'))) {
      const Ledger = (await import('../models/LedgerEntry')).default;
      if (await Ledger.exists({ orgId: String(doc.orgId || doc.companyId), transactionId: String(doc._id), status: 'Posted' }).session(doc.$session())) throw fail('Correct the posted document through its source reversal/credit workflow before changing financial/tax values');
    }
    if (!doc.get('sourceTaxInput')) { if (doc.isNew || doc.isModified('sourceTaxInput')) doc.set('sourceTaxSelection', undefined); return; }
    await applySourceTax(doc, options.kind, doc.$session() || undefined);
  });
  for (const operation of ['findOneAndUpdate', 'updateOne', 'updateMany', 'replaceOne', 'findOneAndReplace'] as const) {
    schema.pre(operation, async function () {
      const update: any = this.getUpdate();
      if (!update) return;
      const paths = Array.isArray(update) ? ['sourceTaxSelection'] : Object.entries(update).flatMap(([key, value]) => key.startsWith('$') && value && typeof value === 'object' ? Object.keys(value as object) : [key]);
      if (paths.some(path => ['sourceTaxInput', 'sourceTaxSelection'].some(field => path === field || path.startsWith(field + '.')))) throw fail('Save source tax selections through document validation; calculated snapshots cannot be patched directly');
      if (operation === 'replaceOne' || operation === 'findOneAndReplace' || paths.some(path => financialFields.some(field => path === field || path.startsWith(field + '.')))) {
        const selected = await this.model.exists({ $and: [this.getFilter(), { sourceTaxInput: { $exists: true, $ne: null } }] }).session(this.getOptions().session || null);
        if (selected) throw fail('Financial changes to a tax-selected document must use document validation and its source correction workflow');
      }
    });
  }
}
