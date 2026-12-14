import Customer from '../../billing/models/Customer';
import Vendor from '../../inventory/models/Vendor';
import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import Invoice from '../../billing/models/Invoice';
import CreditNote from '../../billing/models/CreditNote';
import Bill from '../../inventory/models/Bill';
import VendorCredit from '../../inventory/models/VendorCredit';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from './accountingState';
import { validateTransactionLock } from './transactionLockService';
import { requireTaxRegistration } from './TaxRegistrationService';
import { assertTaxPeriodUnacknowledged } from '../models/TaxFilingEvidence';
import LedgerEntry from '../models/LedgerEntry';
const schema = new mongoose.Schema({ orgId: { type: String, required: true }, kind: String, sourceId: String, sourceHash: String, revision: Number,
  requestId: String, requestHash: String, actorId: String, date: Date, reason: String, evidence: String,
  registrationGstin: String, counterpartyGstin: String, placeOfSupply: String, supplyType: String, reverseCharge: Boolean,
  documentNumber: String, documentDate: Date, nativeCurrency: String, nativeTaxMinor: Number, reportingExchangeRate: Number,
  registrationId: String, registrationRevision: Number, taxableMinor: Number, taxMinor: Number, components: mongoose.Schema.Types.Mixed, lines: [mongoose.Schema.Types.Mixed], previousId: mongoose.Schema.Types.ObjectId
}, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
schema.index({ orgId: 1, kind: 1, sourceId: 1, revision: 1 }, { unique: true });
export const DocumentTaxSnapshot = mongoose.models.DocumentTaxSnapshot || mongoose.model('DocumentTaxSnapshot', schema);
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const heads = ['igst', 'cgst', 'sgst', 'utgst', 'cess'] as const;
const money = (value: unknown) => { if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 100)) || Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) throw fail('Enter an explicit nonnegative two-decimal amount', 400); return Math.round(value * 100); };
const gstin = (value: unknown) => typeof value === 'string' && /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value);
async function source(orgId: string, kind: string, id: string, session?: ClientSession) {
  if (!mongoose.isValidObjectId(id) || !['Invoice', 'CreditNote', 'Bill', 'VendorCredit'].includes(kind)) throw fail('Select an actual supported source kind and document ID', 400);
  const scope = scopedIdFilter(id, orgId);
  const doc = kind === 'Invoice' ? await Invoice.findOne(scope).session(session || null).lean() : kind === 'CreditNote' ? await CreditNote.findOne(scope).session(session || null).lean() : kind === 'Bill' ? await Bill.findOne(scope).session(session || null).lean() : await VendorCredit.findOne(scope).session(session || null).lean();
  if (!doc || ['Draft', 'Pending Approval', 'Void'].includes(doc.status) || ['Draft', 'Pending', 'Rejected'].includes(doc.approvalStatus || '')) throw fail('Select an issued/approved source document in this workspace');
  const data: any = doc;
  const partyId = String(data.customer || data.vendorId || '');
  if (!mongoose.isValidObjectId(partyId) || !(kind === 'Invoice' || kind === 'CreditNote' ? await Customer.exists(scopedIdFilter(partyId, orgId)).session(session || null) : await Vendor.exists(scopedIdFilter(partyId, orgId)).session(session || null))) throw fail('Reconcile the actual source counterparty in this workspace first');
  const date = data.invoiceDate || data.creditNoteDate || data.billDate || data.creditDate;
  const tax = data.taxTotal ?? data.returnTax;
  if (!date || !Number.isFinite(+new Date(date)) || typeof tax !== 'number' || !Number.isFinite(tax) || !data.currency || !/^[A-Z]{3}$/.test(data.currency)) throw fail('Reconcile the actual source document date, explicit tax total and currency first');
  const result = { kind, sourceId: id, documentNumber: data.invoiceNumber || data.creditNoteNumber || data.vendorInvoiceNumber || data.billNumber || data.vendorCreditNumber,
    documentDate: new Date(date), nativeCurrency: data.currency, nativeTaxMinor: money(tax), total: data.total ?? data.totalAmount,
    partyId: String(data.customer || data.vendorId), lines: data.items || data.lineItems, subTotal: data.subTotal, discount: data.discount, adjustment: data.adjustment,
    ...(data.branchId ? { branchId: String(data.branchId) } : {}), ...(data.registrationGstin ? { registrationGstin: data.registrationGstin } : {}),
    ...(data.sourceTaxSelection ? { sourceTaxSelection: data.sourceTaxSelection } : {}) };
  return { ...result, sourceHash: hash(result) };
}
export async function previewDocumentTax(orgId: string, kind: string, id: string, session?: ClientSession) {
  const doc = await source(orgId, kind, id, session);
  const history = await DocumentTaxSnapshot.find({ orgId, kind, sourceId: id }).sort({ revision: -1 }).session(session || null).lean();
  const postingKind = kind as 'Invoice' | 'Bill' | 'CreditNote' | 'VendorCredit'; // source() validated the supported kind above.
  const posting = await LedgerEntry.findOne({ orgId, transactionId: id, transactionType: postingKind, status: 'Posted', reversalOfId: { $exists: false } }).session(session || null).select('sourceTaxEvidence date').lean();
  const selection = doc.sourceTaxSelection, postedSelection = posting?.sourceTaxEvidence?.rawDocument?.sourceTaxSelection;
  const captured = selection?.taxSystem === 'GST' && postedSelection && hash(selection) === hash(postedSelection) ? {
    _id: posting!._id, sourceHash: doc.sourceHash, revision: 0, origin: 'Issued source selection', kind, sourceId: id,
    registrationGstin: selection.registration.gstin, counterpartyGstin: selection.context.counterpartyGstin, placeOfSupply: selection.context.placeOfSupply,
    supplyType: selection.context.supplyType, reverseCharge: selection.context.reverseCharge, documentNumber: doc.documentNumber, documentDate: doc.documentDate,
    components: selection.heads, taxableMinor: selection.taxableINRMinor, taxMinor: selection.taxINRMinor, evidence: selection.context.evidence,
    reportingExchangeRate: selection.reportingExchangeRate
  } : null;
  const current = history[0] ? history[0].sourceHash === doc.sourceHash ? history[0] : null : captured;
  return { source: doc, history, postingEvidence: posting?.sourceTaxEvidence || null, postingDate: posting?.date || null, current, needsReview: !current };
}
export async function reviewDocumentTax(orgId: string, actorId: string, input: any) {
  if (!orgId || !actorId || typeof input.requestId !== 'string' || !/^[\w-]{1,100}$/.test(input.requestId) || typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 1000 || typeof input.evidence !== 'string' || !input.evidence.trim() || input.evidence.length > 1000 || !gstin(input.registrationGstin) || input.counterpartyGstin && !gstin(input.counterpartyGstin) || !/^\d{2}$/.test(input.placeOfSupply || '') || !['IntraState', 'InterState', 'Export', 'ZeroRated', 'Exempt', 'NonGST'].includes(input.supplyType) || typeof input.reverseCharge !== 'boolean' || !Array.isArray(input.lines) || !input.lines.length || input.lines.length > 500) throw fail('Provide actual GST registration, supply details, explicit component lines and review evidence', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const requestHash = hash(input), prior = await DocumentTaxSnapshot.findOne({ orgId, requestId: input.requestId }).session(session);
    if (prior) { if (prior.requestHash !== requestHash) throw fail('Tax review request ID belongs to different details'); return prior; }
    const doc = await source(orgId, input.kind, input.sourceId, session);
    const registration = await requireTaxRegistration(orgId, input.registrationGstin, doc.documentDate, session);
    if (doc.registrationGstin && doc.registrationGstin !== input.registrationGstin) throw fail('Selected registration differs from the actual source registration');
    if (registration.branchId && registration.branchId !== doc.branchId) throw fail('Select the actual source branch registration before recording GST evidence');
    const taxPeriod = doc.documentDate.toISOString().slice(0, 7);
    await assertTaxPeriodUnacknowledged(orgId, input.registrationGstin, taxPeriod, 'GSTR3B', session);
    if (['Invoice', 'CreditNote'].includes(input.kind)) await assertTaxPeriodUnacknowledged(orgId, input.registrationGstin, taxPeriod, 'GSTR1', session);
    if (input.sourceHash !== doc.sourceHash) throw fail('Source financial values changed; refresh the actual tax review');
    const previous = await DocumentTaxSnapshot.findOne({ orgId, kind: input.kind, sourceId: input.sourceId }).sort({ revision: -1 }).session(session);
    if ((input.previousId || '') !== (previous ? String(previous._id) : '')) throw fail('Another tax review was saved; refresh current history before adding a correction');
    await validateTransactionLock(orgId, 'Accountant', doc.documentDate);
    const rate = input.reportingExchangeRate;
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0 || doc.nativeCurrency === 'INR' && rate !== 1) throw fail('Enter the actual supported INR tax-reporting rate; an INR source uses one', 400);
    const totals = { igst: 0, cgst: 0, sgst: 0, utgst: 0, cess: 0 }, seen = new Set<string>(); let taxableMinor = 0;
    const lines = input.lines.map((row: any) => {
      if (!row || typeof row.reference !== 'string' || !row.reference.trim() || row.reference.length > 150 || seen.has(row.reference.trim()) || typeof row.hsnSac !== 'string' || !/^\d{4,8}$/.test(row.hsnSac)) throw fail('Record each actual tax line once with its HSN/SAC and evidence reference', 400);
      seen.add(row.reference.trim()); const taxable = money(row.taxableAmount); taxableMinor += taxable;
      const components: Record<string, number> = {};
      for (const head of heads) { const amount = money(row[head]); components[head] = amount; totals[head] += amount; }
      if (components.sgst && components.utgst) throw fail('Review state versus union-territory tax on this actual line');
      return { reference: row.reference.trim(), hsnSac: row.hsnSac, taxableMinor: taxable, ...components };
    });
    const taxMinor = Object.values(totals).reduce((sum, value) => sum + value, 0);
    const assessedNativeMinor = doc.sourceTaxSelection?.context?.reverseCharge ? doc.sourceTaxSelection.assessedTaxMinor : doc.nativeTaxMinor;
    if (!Number.isSafeInteger(taxableMinor) || !Number.isSafeInteger(taxMinor) || taxMinor !== Math.round(assessedNativeMinor * rate)) throw fail('Reviewed INR component totals must exactly reconcile to the saved assessed/native tax and actual reporting rate');
    if (input.supplyType === 'IntraState' && (input.registrationGstin.slice(0, 2) !== input.placeOfSupply || totals.igst)) throw fail('Review intra-state place of supply and component classification');
    if (input.supplyType === 'InterState' && (input.registrationGstin.slice(0, 2) === input.placeOfSupply || totals.cgst || totals.sgst || totals.utgst)) throw fail('Review inter-state place of supply and component classification');
    if (['Exempt', 'NonGST'].includes(input.supplyType) && taxMinor) throw fail('An exempt/non-GST review cannot carry GST component tax');
    const docId = new mongoose.Types.ObjectId();
    return new DocumentTaxSnapshot({ _id: docId, orgId, actorId, requestId: input.requestId, requestHash, kind: input.kind, sourceId: input.sourceId, sourceHash: doc.sourceHash,
      revision: (previous?.revision || 0) + 1, previousId: previous?._id, date: new Date(), documentNumber: doc.documentNumber, documentDate: doc.documentDate,
      nativeCurrency: doc.nativeCurrency, nativeTaxMinor: doc.nativeTaxMinor, registrationId: String(registration._id), registrationRevision: registration.revision, registrationGstin: input.registrationGstin, counterpartyGstin: input.counterpartyGstin || '', placeOfSupply: input.placeOfSupply,
      supplyType: input.supplyType, reverseCharge: input.reverseCharge, reportingExchangeRate: rate, taxableMinor, taxMinor, components: totals, lines, reason: input.reason.trim(), evidence: input.evidence.trim() }).save({ session });
  });
}

export async function attachReviewedTaxSnapshots(orgId: string, records: any[]) {
  const snapshots = await DocumentTaxSnapshot.find({ orgId, sourceId: { $in: records.map(row => row.id) } }).sort({ revision: -1 }).lean();
  const latest = new Map<string, any>();
  const postings = await LedgerEntry.find({ orgId, transactionId: { $in: records.map(row => row.id) }, status: 'Posted', reversalOfId: { $exists: false } }).select('transactionId transactionType sourceTaxEvidence.status').lean();
  const postingStatus = new Map(postings.map(row => [row.transactionType + ':' + row.transactionId, row.sourceTaxEvidence?.status || 'Historical journal has no original tax evidence']));
  for (const snapshot of snapshots) { const key = snapshot.kind + ':' + snapshot.sourceId; if (!latest.has(key)) latest.set(key, snapshot); }
  return Promise.all(records.map(async row => {
    const kind = row.kind === 'Credit note' ? 'CreditNote' : row.kind;
    let saved = latest.get(kind + ':' + row.id);
    row = { ...row, postingTaxEvidenceStatus: postingStatus.get(kind + ':' + row.id) || 'Financial posting evidence unavailable' };
    if (!saved) {
      try { saved = (await previewDocumentTax(orgId, kind, row.id)).current; }
      catch (failure: any) { if (failure?.statusCode >= 400 && failure?.statusCode < 500) return { ...row, taxSnapshotStatus: 'Source evidence requires reconciliation' }; throw failure; }
      if (!saved) return { ...row, taxSnapshotStatus: 'Not reviewed' };
    }
    let doc;
    try { doc = await source(orgId, kind, row.id); } catch (failure) { if (failure && typeof failure === 'object' && 'statusCode' in failure && typeof failure.statusCode === 'number' && failure.statusCode >= 400 && failure.statusCode < 500) return { ...row, taxSnapshotStatus: 'Source evidence requires reconciliation', taxSnapshotRevision: saved.revision, review: [...(row.review || []), 'Original document or counterparty evidence no longer reconciles to its saved tax review'] }; throw failure; }
    if (saved.sourceHash !== doc.sourceHash) return { ...row, taxSnapshotStatus: 'Source changed; review required', taxSnapshotRevision: saved.revision };
    return { ...row, taxSnapshotStatus: 'Current reviewed source', taxSnapshotRevision: saved.revision, taxSnapshotId: String(saved._id),
      registrationGstin: saved.registrationGstin, gstin: saved.counterpartyGstin || null, placeOfSupply: saved.placeOfSupply, supplyType: saved.supplyType,
      reverseCharge: saved.reverseCharge, reviewedTaxINR: saved.taxMinor / 100, reviewedTaxableINR: saved.taxableMinor / 100,
      igst: saved.components.igst / 100, cgst: saved.components.cgst / 100, sgst: saved.components.sgst / 100, utgst: saved.components.utgst / 100, cess: saved.components.cess / 100,
      taxEvidence: saved.evidence, review: (row.review || []).filter((message: string) => !['GST components and place of supply are not captured in an immutable tax snapshot', 'INR reporting values require reconciliation'].includes(message)) };
  }));
}
