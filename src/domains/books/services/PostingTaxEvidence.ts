import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { requestContext } from '../../../context';
import { Tax } from '../models/Tax';
import { applySourceTax } from './SourceTaxPlugin';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
const kinds = ['Invoice', 'Bill', 'CreditNote', 'VendorCredit'];
const reference = (value: any) => value === null || value === undefined ? null : String(value?._id || value);
const canonical = (value: any): any => value instanceof Date ? value.toISOString() : value instanceof mongoose.Types.ObjectId ? String(value)
  : Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().filter(key => value[key] !== undefined).map(key => [key, canonical(value[key])])) : value;
const digest = (value: any) => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
async function sourceModel(kind: string): Promise<mongoose.Model<any>> {
  switch (kind) {
    case 'Invoice': return (await import('../../billing/models/Invoice')).default;
    case 'CreditNote': return (await import('../../billing/models/CreditNote')).default;
    case 'Bill': return (await import('../../inventory/models/Bill')).default;
    case 'VendorCredit': return (await import('../../inventory/models/VendorCredit')).default;
    default: throw fail('Unsupported financial tax source');
  }
}
/** Captures actual posting-time source evidence; it does not manufacture a statutory GST snapshot. */
export async function capturePostingTaxEvidence(orgId: string, id: string, kind: string, session: ClientSession,
  existing: any, provided?: mongoose.Document) {
  if (!kinds.includes(kind)) return undefined;
  if (existing && !existing.sourceTaxEvidence) return undefined; // Do not invent original evidence for historical journals.
  let doc: any;
  if (provided) {
    if (!(provided instanceof mongoose.Document)) throw fail('Posting tax source must be the actual server document');
    const modelName = (provided.constructor as typeof mongoose.Model).modelName;
    if (!(kind === 'Bill' ? ['Bill', 'BooksBill'] : [kind]).includes(modelName)) throw fail('Posting tax source model does not match the financial document kind');
    if (provided.get('sourceTaxInput')) await applySourceTax(provided, kind, session);
    doc = provided.toObject({ depopulate: true });
    if (String(doc._id) !== id || String(doc.orgId || doc.companyId || '') !== orgId) throw fail('Posting tax source does not belong to this document/workspace');
  } else if (mongoose.isValidObjectId(id)) {
    doc = await (await sourceModel(kind)).findOne(scopedIdFilter(id, orgId)).session(session).lean();
  }
  if (!doc) {
    // Older integrations also use Invoice for opening/challan journals. Preserve that distinction explicitly.
    if (existing?.sourceTaxEvidence) return existing.sourceTaxEvidence;
    return { kind, sourceId: id, sourceHash: null, captureContext: 'FinancialPosting', status: 'Financial source unavailable; reconciliation required',
      statutoryReady: false, missing: ['Actual Invoice/Bill/Credit source is unavailable; this journal cannot establish a tax document'] };
  }
  const lineFields = ['quantity', 'qty', 'rate', 'amount', 'taxRate', 'taxAmount', 'discountAmount', 'taxMasterId', 'taxGroupId', 'hsnSac', 'account'];
  const raw = canonical({ kind, sourceId: id, documentNumber: doc.invoiceNumber || doc.creditNoteNumber || doc.vendorInvoiceNumber || doc.vendorCreditNumber || doc.billNumber,
    documentDate: doc.invoiceDate || doc.creditNoteDate || doc.billDate || doc.creditDate,
    partyId: reference(doc.customer || doc.vendorId), branchId: reference(doc.branchId), registrationGstin: doc.registrationGstin ?? null,
    currency: doc.currency ?? null, exchangeRate: doc.exchangeRate ?? null, baseCurrency: doc.baseCurrency ?? null,
    subTotal: doc.subTotal ?? null, discount: doc.discount ?? null, discountType: doc.discountType ?? null, discountValue: doc.discountValue ?? null,
    taxTotal: doc.taxTotal ?? doc.returnTax ?? null, total: doc.total ?? doc.totalAmount ?? null, adjustment: doc.adjustment ?? null,
    withholdingType: doc.taxWithheldType ?? null, withholdingAmount: doc.taxWithheldAmount ?? doc.returnWithheld ?? null,
    taxMasterId: reference(doc.taxMasterId || doc.taxGroupId),
    sourceTaxInput: doc.sourceTaxInput || null, sourceTaxSelection: doc.sourceTaxSelection || null,
    lines: (doc.items || doc.lineItems || []).map((line: any) => ({ sourceLineId: reference(line._id), itemId: reference(line.item || line.itemId),
      ...Object.fromEntries(lineFields.filter(key => line[key] !== undefined).map(key => [key, line[key]])) })) });
  const sourceHash = digest(raw);
  if (existing?.sourceTaxEvidence) {
    if (existing.sourceTaxEvidence.sourceHash !== sourceHash) throw fail('Source tax/financial evidence changed after posting; use the original document correction workflow');
    return existing.sourceTaxEvidence;
  }
  const ids: string[] = [...new Set<string>([raw.taxMasterId, ...raw.lines.map((line: any) => reference(line.taxMasterId || line.taxGroupId)), ...(raw.sourceTaxSelection?.lines || []).map((line: any) => reference(line.taxMasterId))].filter((value): value is string => !!value))];
  if (ids.some(id => !mongoose.isValidObjectId(id))) throw fail('Reconcile the actual selected tax-master references before posting');
  const masters = ids.length ? await Tax.find({ orgId, _id: { $in: ids } }).session(session).lean() : [];
  if (masters.length !== ids.length) throw fail('Selected tax master is unavailable in this workspace');
  const partyModel = kind === 'Invoice' || kind === 'CreditNote' ? (await import('../../billing/models/Customer')).default : (await import('../../inventory/models/Vendor')).default;
  const party: any = raw.partyId && mongoose.isValidObjectId(raw.partyId) ? await (partyModel as mongoose.Model<any>).findOne(scopedIdFilter(raw.partyId, orgId)).session(session).select('gstin taxId displayName name companyName').lean() : null;
  const missing: string[] = raw.sourceTaxSelection?.taxSystem === 'GST' ? [] : ['GST registration/HSN/component classification needs the document tax review workflow'];
  if (!raw.currency) missing.push('Actual native currency is missing from the source');
  if (raw.taxTotal === null) missing.push('Explicit source tax total is missing');
  if (!ids.length) missing.push('Source does not retain an actual tax-master selection');
  if (!party) missing.push('Counterparty source identity needs reconciliation');
  return { kind, sourceId: id, sourceHash, captureContext: 'FinancialPosting', status: raw.sourceTaxSelection?.taxSystem === 'GST' ? 'Configured GST source selection captured; return review remains separate' : 'Actual financial source captured; statutory review required',
    evidenceOrigin: 'Source record at this financial posting; not reconstructed original issue evidence for historical recovery',
    statutoryReady: false, capturedAt: new Date(), actorId: requestContext.getStore()?.userId || null, rawDocument: raw,
    counterparty: party ? { id: String(party._id), gstin: party.gstin ?? null, taxId: party.taxId ?? null, name: party.displayName || party.name || party.companyName || null } : null,
    selectedTaxMasters: masters.map((master: any) => ({ id: String(master._id), regime: master.regime, name: master.name, taxType: master.taxType,
      totalRate: master.totalRate, components: master.components, activeAtCapture: master.isActive })), missing };
}
