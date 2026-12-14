import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import { lockAccountingState } from './accountingState';
import { previewDocumentTax } from './DocumentTaxSnapshotService';
import { validateTransactionLock } from './transactionLockService';
import { assertTaxPeriodUnacknowledged } from '../models/TaxFilingEvidence';

const fail = (message: string, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const heads = ['igst', 'cgst', 'sgst', 'utgst', 'cess'] as const;
const gstin = (value: unknown): value is string => typeof value === 'string' && /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value);
const text = (value: unknown, label: string, max = 1000): string => { if (typeof value !== 'string' || !value.trim() || value.length > max) throw fail('Provide ' + label); return value.trim(); };
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const minor = (value: unknown) => { if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 100)) || Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) throw fail('Provide explicit nonnegative two-decimal INR amounts for every component'); return Math.round(value * 100); };
const period = (value: unknown): string => { if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value) || Number(value.slice(0, 4)) < 1900 || Number(value.slice(0, 4)) > 9998) throw fail('Provide statement period YYYY-MM'); return value; };
const date = (value: unknown): string => { if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) throw fail('Provide an actual invoice date YYYY-MM-DD'); return value; };
const schema = new mongoose.Schema({ orgId: { type: String, required: true }, requestId: String, requestHash: String, actorId: String,
  registrationGstin: String, period: String, evidence: String, contentHash: String, originalFileName: String,
  originalPayload: mongoose.Schema.Types.Mixed, rows: [mongoose.Schema.Types.Mixed], supersedesId: String,
  supersededById: String, supersessionReason: String, supersededAt: Date }, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
schema.index({ orgId: 1, registrationGstin: 1, period: 1, contentHash: 1 }, { unique: true });
export const GstStatement = mongoose.models.GstStatement || mongoose.model('GstStatement', schema);
const reviewSchema = new mongoose.Schema({ orgId: { type: String, required: true }, requestId: String, requestHash: String, actorId: String,
  statementId: String, rowId: String, sourceId: String, kind: String, snapshotId: String, revision: Number, previousId: String,
  decision: String, eligibleMinor: mongoose.Schema.Types.Mixed, reason: String, evidence: String }, { timestamps: true });
reviewSchema.index({ orgId: 1, requestId: 1 }, { unique: true });
reviewSchema.index({ orgId: 1, statementId: 1, rowId: 1, revision: 1 }, { unique: true });
export const GstItcReview = mongoose.models.GstItcReview || mongoose.model('GstItcReview', reviewSchema);

/** Explicit reviewed mapping, not a claim to accept arbitrary GST portal JSON formats. */
export async function importGstStatement(orgId: string, actorId: string, input: any) {
  if (!gstin(input?.registrationGstin)) throw fail('Provide the actual recipient GSTIN');
  const taxPeriod = period(input.period), evidence = text(input.evidence, 'statement download and mapping evidence');
  const fileName = text(input.originalFileName, 'original statement file name', 200);
  text(input.requestId, 'a stable request ID', 100);
  if (typeof input.originalPayload !== 'string' || !input.originalPayload.trim() || Buffer.byteLength(input.originalPayload, 'utf8') > 1000000) throw fail('Attach the original statement text, at most 1 MB');
  let original: any;
  try { original = JSON.parse(input.originalPayload); } catch { throw fail('The original statement must be valid JSON'); }
  if (!original || typeof original !== 'object' || Array.isArray(original)) throw fail('The original statement must be a JSON object');
  // A mapping is an explicit extraction from the uploaded document. Never manufacture portal rows.
  if (!Array.isArray(input.rows) || !input.rows.length || input.rows.length > 1000) throw fail('Map 1 to 1000 original statement documents per import');
  const identities = new Set<string>();
  const rows = input.rows.map((row: any) => {
    if (!row || !gstin(row.supplierGstin) || !['Invoice', 'CreditNote', 'DebitNote'].includes(row.documentType) || !['Available', 'NotAvailable', 'Rejected', 'NotEstablished'].includes(row.portalEligibility)) throw fail('Map actual supplier GSTIN, document type and portal eligibility classification');
    const number = text(row.documentNumber, 'original supplier document number', 100), documentDate = date(row.documentDate);
    const path = text(row.originalPath, 'original statement JSON pointer', 500);
    if (!path.startsWith('/') || path.split('/').some((part: string) => ['__proto__', 'constructor', 'prototype'].includes(part))) throw fail('Use an RFC 6901 JSON pointer to the original document');
    let entry: any = original;
    for (const part of path.slice(1).split('/')) { const key = part.replace(/~1/g, '/').replace(/~0/g, '~'); if (!entry || typeof entry !== 'object' || !Object.prototype.hasOwnProperty.call(entry, key)) throw fail('Mapped statement document is missing from the attached original JSON'); entry = entry[key]; }
    if (!entry || typeof entry !== 'object') throw fail('The mapped original document must be an object');
    const identity = [row.supplierGstin, row.documentType, number, documentDate].join('|');
    if (identities.has(identity)) throw fail('Duplicate supplier document identity in this import'); identities.add(identity);
    const components = Object.fromEntries(heads.map(head => [head, minor(row[head])]));
    if (!Number.isSafeInteger(Object.values(components).reduce((sum, amount) => sum + amount, 0))) throw fail('Component total exceeds supported monetary precision');
    const taxableMinor = minor(row.taxableAmount);
    return { rowId: digest(identity), supplierGstin: row.supplierGstin, documentType: row.documentType, documentNumber: number, documentDate,
      portalEligibility: row.portalEligibility, taxableMinor, components, originalPath: path, originalDocument: entry };
  });
  const contentHash = digest({ original: input.originalPayload, rows });
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const requestHash = digest(input), prior = await GstStatement.findOne({ orgId, requestId: input.requestId }).session(session);
    if (prior) { if (prior.requestHash !== requestHash) throw fail('Request ID belongs to different statement details', 409); return prior; }
    if (await GstStatement.exists({ orgId, registrationGstin: input.registrationGstin, period: taxPeriod, contentHash }).session(session)) throw fail('This exact statement and mapping are already imported; use the saved import', 409);
    let replaced: any = null;
    if (input.supersedesId) {
      if (typeof input.supersedesId !== 'string' || !mongoose.isValidObjectId(input.supersedesId)) throw fail('Select an actual current import to supersede');
      replaced = await GstStatement.findOne({ orgId, _id: input.supersedesId, registrationGstin: input.registrationGstin, period: taxPeriod }).session(session);
      if (!replaced || replaced.supersededById) throw fail('Only a current import for the same registration/period can be superseded', 409);
      text(input.supersessionReason, 'the actual download/mapping replacement reason');
      await assertTaxPeriodUnacknowledged(orgId, input.registrationGstin, taxPeriod, 'GSTR3B', session);
      const reviews = await GstItcReview.aggregate([{ $match: { orgId, statementId: input.supersedesId } }, { $sort: { revision: -1 } },
        { $group: { _id: '$rowId', latest: { $first: '$$ROOT' } } }]).session(session);
      if (reviews.some((row: any) => ['Eligible', 'CreditReversal'].includes(row.latest.decision))) throw fail('Reverse positive reviews in the original import before superseding it', 409);
    }
    // Reimports/amendments stay visible, but cannot silently produce two current claims for one document.
    const created = await new GstStatement({ orgId, actorId, requestId: input.requestId, requestHash, registrationGstin: input.registrationGstin, period: taxPeriod,
      evidence, contentHash, originalFileName: fileName, originalPayload: input.originalPayload, rows, supersedesId: replaced ? String(replaced._id) : undefined,
      supersessionReason: replaced ? input.supersessionReason.trim() : undefined }).save({ session });
    if (replaced) { replaced.supersededById = String(created._id); replaced.supersededAt = new Date(); await replaced.save({ session }); }
    return created;
  });
}

export async function listGstStatements(orgId: string, selectedPeriod: unknown, selectedPage: unknown = 1) {
  const page = Number(selectedPage), limit = 20;
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger((page - 1) * limit)) throw fail('Select a valid statement page');
  const filter = { orgId, period: period(selectedPeriod) };
  const [records, total] = await Promise.all([GstStatement.find(filter).select('-originalPayload -rows.originalDocument').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), GstStatement.countDocuments(filter)]);
  return { records, total, page, pages: Math.ceil(total / limit) };
}

export async function reconcileGstRow(orgId: string, statementId: string, rowId: string, kind: string, sourceId: string, session?: mongoose.ClientSession) {
  if (!mongoose.isValidObjectId(statementId)) throw fail('Select a saved statement');
  if (typeof sourceId !== 'string' || !mongoose.isValidObjectId(sourceId)) throw fail('Select an actual workspace source document ID');
  const statement = await GstStatement.findOne({ orgId, _id: statementId }).session(session || null).lean();
  const row = (statement as any)?.rows?.find((item: any) => item.rowId === rowId);
  if (!statement || !row) throw fail('Statement document is unavailable in this workspace', 404);
  if (!['Bill', 'VendorCredit'].includes(kind)) throw fail('Select an actual bill or vendor credit');
  const mismatch: string[] = [];
  if ((statement as any).supersededById) mismatch.push('This original statement has been superseded; use its replacement for current review');
  let preview: Awaited<ReturnType<typeof previewDocumentTax>> | null = null;
  try { preview = await previewDocumentTax(orgId, kind, sourceId, session); }
  catch (error: any) { if (typeof error?.statusCode !== 'number' || error.statusCode < 400 || error.statusCode >= 500) throw error; mismatch.push(error.message); }
  const snapshot: any = preview?.current;
  if (!snapshot) mismatch.push('Source tax evidence needs a current review');
  else {
    if ((statement as any).registrationGstin !== snapshot.registrationGstin) mismatch.push('Recipient registration differs');
    if (row.supplierGstin !== snapshot.counterpartyGstin) mismatch.push('Supplier GSTIN differs');
    if (row.documentNumber !== snapshot.documentNumber) mismatch.push('Supplier document number differs');
    if (row.documentDate !== new Date(snapshot.documentDate).toISOString().slice(0, 10)) mismatch.push('Supplier document date differs');
    if ((kind === 'Bill' ? 'Invoice' : 'CreditNote') !== row.documentType) mismatch.push('Document type differs');
    if (row.taxableMinor !== snapshot.taxableMinor) mismatch.push('Taxable value differs');
    for (const head of heads) if (row.components[head] !== snapshot.components[head]) mismatch.push(head.toUpperCase() + ' amount differs');
  }
  const history = await GstItcReview.find({ orgId, statementId, rowId }).sort({ revision: -1 }).session(session || null).lean();
  return { statementId, row, source: preview?.source || null, snapshotId: snapshot ? String(snapshot._id) : null, mismatch,
    reverseCharge: snapshot?.reverseCharge === true, registrationGstin: snapshot?.registrationGstin || null,
    matchStatus: mismatch.length ? 'Mismatch' : 'Exact mapped evidence match', history, portalEligibility: row.portalEligibility,
    currentReview: history[0] && history[0].sourceId === sourceId && history[0].kind === kind && (history[0].decision === 'Reversed' || snapshot && history[0].snapshotId === String(snapshot._id)) ? history[0] : null };
}

export async function reviewGstItc(orgId: string, actorId: string, input: any) {
  text(input?.requestId, 'a stable review request ID', 100);
  const reason = text(input.reason, 'the eligibility/reversal reason'), evidence = text(input.evidence, 'eligibility review evidence');
  if (!['Eligible', 'CreditReversal', 'Ineligible', 'Deferred', 'Reversed'].includes(input.decision)) throw fail('Select an explicit eligibility decision');
  const amounts = Object.fromEntries(heads.map(head => [head, minor(input[head])]));
  if (!Number.isSafeInteger(Object.values(amounts).reduce((sum, amount) => sum + amount, 0))) throw fail('Reviewed total exceeds supported monetary precision');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const requestHash = digest(input), prior = await GstItcReview.findOne({ orgId, requestId: input.requestId }).session(session);
    if (prior) { if (prior.requestHash !== requestHash) throw fail('Request ID belongs to another eligibility decision', 409); return prior; }
    const actual = await reconcileGstRow(orgId, input.statementId, input.rowId, input.kind, input.sourceId, session);
    const previous = await GstItcReview.findOne({ orgId, statementId: input.statementId, rowId: input.rowId }).sort({ revision: -1 }).session(session);
    if (previous && (previous.kind !== input.kind || previous.sourceId !== input.sourceId) && ['Eligible', 'CreditReversal'].includes(previous.decision)) throw fail('Reverse the current positive eligibility/credit decision before remapping this row to another source', 409);
    if ((input.previousId || '') !== (previous ? String(previous._id) : '') || input.snapshotId !== actual.snapshotId) throw fail('Reconciliation changed; refresh before reviewing ITC', 409);
    const statement = await GstStatement.findOne({ orgId, _id: input.statementId }).session(session);
    await validateTransactionLock(orgId, 'Accountant', new Date((statement as any).period + '-01T00:00:00.000Z'));
    await assertTaxPeriodUnacknowledged(orgId, (statement as any).registrationGstin, (statement as any).period, 'GSTR3B', session);
    if (['Eligible', 'CreditReversal'].includes(input.decision)) {
      if (input.decision === 'Eligible' && actual.reverseCharge) {
        const { rcmDischargedComponents } = await import('./TaxCashService');
        const [claimYear, claimMonth] = (statement as any).period.split('-').map(Number);
        const paid = await rcmDischargedComponents(orgId, input.sourceId, input.snapshotId, actual.registrationGstin, session, new Date(Date.UTC(claimYear, claimMonth, 1) - 1));
        for (const head of heads) if (amounts[head] > paid[head]) throw fail('RCM eligible component exceeds the actual source-linked cash discharge; record the actual allocation evidence first', 409);
      }
      if (actual.mismatch.length || actual.portalEligibility !== 'Available' || (input.decision === 'Eligible' ? input.kind !== 'Bill' : input.kind !== 'VendorCredit')) throw fail('Eligibility/reversal requires an exact current source match, available portal classification and the corresponding bill/vendor-credit kind', 409);
      for (const head of heads) if (amounts[head] > actual.row.components[head]) throw fail('Reviewed ITC exceeds the matched component', 409);
      if (!Object.values(amounts).some(value => value > 0)) throw fail('An eligible review requires a positive reviewed amount');
      const existing = await GstItcReview.aggregate([{ $match: { orgId, sourceId: input.sourceId, kind: input.kind } }, { $sort: { revision: -1, createdAt: -1 } },
        { $group: { _id: { statementId: '$statementId', rowId: '$rowId' }, latest: { $first: '$$ROOT' } } }]).session(session);
      if (existing.some((record: any) => ['Eligible', 'CreditReversal'].includes(record.latest.decision) && (record.latest.statementId !== input.statementId || record.latest.rowId !== input.rowId))) throw fail('This source already has an active eligibility/reversal review in another statement; reverse it before remapping', 409);
      const importsForRegistration = await GstStatement.find({ orgId, registrationGstin: (statement as any).registrationGstin }).select('_id').session(session).lean();
      const otherClaims = await GstItcReview.aggregate([{ $match: { orgId, rowId: input.rowId, statementId: { $in: importsForRegistration.map((item: any) => String(item._id)) } } },
        { $sort: { revision: -1, createdAt: -1 } }, { $group: { _id: { statementId: '$statementId', rowId: '$rowId' }, latest: { $first: '$$ROOT' } } }]).session(session);
      if (otherClaims.some((record: any) => ['Eligible', 'CreditReversal'].includes(record.latest.decision) && record.latest.statementId !== input.statementId)) throw fail('This supplier document already has an active review in another import/period for this registration; reverse it before claiming its replacement', 409);
    } else if (Object.values(amounts).some(value => value !== 0)) throw fail('Ineligible, deferred and reversed decisions must explicitly carry zero eligible ITC');
    if (input.decision === 'Reversed' && !['Eligible', 'CreditReversal'].includes(previous?.decision)) throw fail('Only an existing eligible/credit-reversal decision can be reversed', 409);
    return new GstItcReview({ orgId, actorId, requestId: input.requestId, requestHash, statementId: input.statementId, rowId: input.rowId,
      sourceId: input.sourceId, kind: input.kind, snapshotId: input.decision === 'Reversed' ? previous?.snapshotId : actual.snapshotId, revision: (previous?.revision || 0) + 1,
      previousId: previous ? String(previous._id) : undefined, decision: input.decision, eligibleMinor: amounts, reason, evidence }).save({ session });
  });
}

export async function attachGstStatementReviews(orgId: string, selectedPeriod: string, records: any[]) {
  const statements = await GstStatement.find({ orgId, period: period(selectedPeriod), supersededById: { $exists: false } }).select('-originalPayload -rows.originalDocument').lean();
  const statementIds = statements.map((item: any) => String(item._id));
  const reviews = await GstItcReview.find({ orgId, statementId: { $in: statementIds } }).sort({ revision: -1 }).lean();
  const latest = new Map<string, any>();
  for (const review of reviews) { const key = review.statementId + ':' + review.rowId; if (!latest.has(key)) latest.set(key, review); }
  const linked = [...latest.values()];
  const reviewed = await Promise.all(linked.map(async decision => ({ decision, reconciliation: await reconcileGstRow(orgId, decision.statementId, decision.rowId, decision.kind, decision.sourceId) })));
  const result = await Promise.all(records.map(async row => {
    const decisions = linked.filter(review => review.sourceId === row.id && review.kind === row.kind);
    if (!decisions.length) return { ...row, portalMatchStatus: statements.length ? 'Imported statements available; source mapping/review outstanding' : 'No statement imported for selected period', eligibleITC: null };
    const matches = reviewed.filter(item => decisions.includes(item.decision));
    const active = matches.filter(item => ['Eligible', 'CreditReversal'].includes(item.reconciliation.currentReview?.decision) && !item.reconciliation.mismatch.length && item.reconciliation.portalEligibility === 'Available');
    const stale = matches.some(item => item.decision.decision !== 'Reversed' && (!item.reconciliation.currentReview || item.reconciliation.mismatch.length));
    const eligibleITC = !stale && active.length <= 1 ? active.reduce((sum, item) => sum + (item.decision.decision === 'CreditReversal' ? -1 : 1) * Object.values(item.decision.eligibleMinor as Record<string, number>).reduce((part, amount) => part + amount, 0), 0) / 100 : null;
    return { ...row, portalMatchStatus: stale ? 'Source or mapping changed; review required' : 'Reviewed statement mapping', eligibleITC,
      itcReviews: matches.map(item => ({ statementId: item.decision.statementId, rowId: item.decision.rowId, decision: item.decision.decision,
        revision: item.decision.revision, mismatch: item.reconciliation.mismatch, current: !!item.reconciliation.currentReview, reason: item.decision.reason, evidence: item.decision.evidence })) };
  }));
  const reviewedRows = new Set(linked.map(review => review.statementId + ':' + review.rowId));
  const unmappedStatementDocumentCount = statements.reduce((sum: number, item: any) => sum + item.rows.filter((row: any) => !reviewedRows.has(String(item._id) + ':' + row.rowId)).length, 0);
  const unresolved = reviewed.some(item => item.decision.decision !== 'Reversed' && (!item.reconciliation.currentReview || item.reconciliation.mismatch.length || item.decision.decision === 'Deferred'));
  const eligibleMinor = reviewed.reduce((sum, item) => sum + (['Eligible', 'CreditReversal'].includes(item.decision.decision) ? (item.decision.decision === 'CreditReversal' ? -1 : 1) * Object.values(item.decision.eligibleMinor as Record<string, number>).reduce((part, value) => part + value, 0) : 0), 0);
  return { records: result, importedStatementCount: statements.length, unmappedStatementDocumentCount,
    verifiedEligibleITC: statements.length && !unmappedStatementDocumentCount && !unresolved && Number.isSafeInteger(eligibleMinor) ? eligibleMinor / 100 : null,
    statementReviews: reviewed.map(item => ({ statementId: item.decision.statementId, rowId: item.decision.rowId, sourceId: item.decision.sourceId, kind: item.decision.kind,
      registrationGstin: (statements.find((statement: any) => String(statement._id) === item.decision.statementId) as any)?.registrationGstin,
      number: item.reconciliation.row.documentNumber, date: item.reconciliation.row.documentDate, supplierGstin: item.reconciliation.row.supplierGstin,
      decision: item.decision.decision, current: !!item.reconciliation.currentReview, mismatch: item.reconciliation.mismatch, eligibleMinor: item.decision.eligibleMinor })) };
}
