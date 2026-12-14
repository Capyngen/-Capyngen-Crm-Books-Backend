import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import { GstComplianceService } from './GstComplianceService';
import { TaxCashEvent } from './TaxCashService';
import { TaxFilingEvidence } from '../models/TaxFilingEvidence';
import { TaxRegistration } from './TaxRegistrationService';
import { lockAccountingState } from './accountingState';
const fail = (message: string, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const text = (value: unknown, name: string, max = 1000) => { if (typeof value !== 'string' || !value.trim() || value.length > max) throw fail('Provide actual ' + name); return value.trim(); };
function selection(input: any) {
  if (!input || typeof input.gstin !== 'string' || !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(input.gstin) || typeof input.period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(input.period) || Number(input.period.slice(0, 4)) < 1900 || Number(input.period.slice(0, 4)) > 9998 || !['GSTR1', 'GSTR3B'].includes(input.returnType)) throw fail('Select actual registration, monthly period and return type');
  return { gstin: input.gstin, period: input.period, returnType: input.returnType };
}
const schema = new mongoose.Schema({ orgId: { type: String, required: true }, gstin: String, period: String, returnType: String,
  revision: Number, actorId: String, requestId: String, requestHash: String, fingerprint: String, evidence: String, reason: String,
  package: mongoose.Schema.Types.Mixed }, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
schema.index({ orgId: 1, gstin: 1, period: 1, returnType: 1, revision: 1 }, { unique: true });
export const TaxReturnPreparation = mongoose.models.TaxReturnPreparation || mongoose.model('TaxReturnPreparation', schema);
export async function previewTaxReturnEvidence(orgId: string, input: any) {
  const selected = selection(input), [year, month] = selected.period.split('-').map(Number);
  const registration: any = await TaxRegistration.findOne({ orgId, gstin: selected.gstin }).sort({ revision: -1 }).lean();
  if (!registration || registration.effectiveFrom >= new Date(Date.UTC(year, month, 1)) || registration.effectiveUntil && registration.effectiveUntil < new Date(Date.UTC(year, month - 1, 1))) throw fail('Configure the actual registration validity for this return period', 409);
  const [outward, inward, cashEvents, filingHistory, preparationHistory] = await Promise.all([
    GstComplianceService.getGSTR1Summary(orgId, month, year),
    selected.returnType === 'GSTR3B' ? GstComplianceService.getGSTR2BITCReconciliation(orgId, month, year) : Promise.resolve(null),
    TaxCashEvent.find({ orgId, registrationGstin: selected.gstin, period: selected.period }).sort({ createdAt: 1, _id: 1 }).lean(),
    TaxFilingEvidence.find({ orgId, ...selected }).sort({ revision: -1 }).lean(),
    TaxReturnPreparation.find({ orgId, ...selected }).select('-package').sort({ revision: -1 }).lean()
  ]);
  const outwardRows = outward.records.filter((row: any) => !row.registrationGstin || row.registrationGstin === selected.gstin);
  const inwardRows = inward?.records.filter((row: any) => !row.registrationGstin || row.registrationGstin === selected.gstin) || [];
  const blockers: string[] = [];
  if ([...outwardRows, ...inwardRows].some(row => row.taxSnapshotStatus !== 'Current reviewed source')) blockers.push('Source documents without a current tax review need reconciliation. Unknown registrations cannot be silently excluded.');
  if ([...outwardRows, ...inwardRows].some(row => row.reverseCharge)) blockers.push('Reverse-charge statutory liability and credit treatment need a completed statutory return workflow.');
  if (registration.registrationType !== 'Regular') blockers.push('This registration classification needs its specific statutory return workflow.');
  if (selected.returnType === 'GSTR3B') blockers.push('Statutory credit utilisation, amendments, opening/carry-forward credit and return-table mapping require the complete statutory return workflow.');
  const reversed = new Set(cashEvents.filter((row: any) => row.kind === 'Reversal').map((row: any) => row.reversalOfId));
  const activeAllocations = cashEvents.filter((row: any) => row.kind === 'Allocation' && !reversed.has(String(row._id)));
  const payload = { ...selected, registration: { id: String(registration._id), revision: registration.revision, legalName: registration.legalName, registrationType: registration.registrationType },
    basis: 'Reviewed ERP evidence package for external return preparation. Not a GST portal upload format, statutory computation or filed return.',
    filingReady: false, blockers, outward: outwardRows, inward: inwardRows,
    statementReviews: inward?.statementReviews.filter((row: any) => row.registrationGstin === selected.gstin) || [], cashAllocations: activeAllocations,
    recordedCashDischargedINR: activeAllocations.reduce((sum: number, row: any) => sum + row.amountMinor, 0) / 100 };
  return { package: payload, fingerprint: hash(payload), preparationHistory, filingHistory };
}
export async function prepareTaxReturnEvidence(orgId: string, actorId: string, input: any) {
  const selected = selection(input), evidence = text(input.evidence, 'review evidence'), reason = text(input.reason, 'preparation reason'); text(input.requestId, 'stable request ID', 100);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const requestHash = hash(input), prior = await TaxReturnPreparation.findOne({ orgId, requestId: input.requestId }).session(session);
    if (prior) { if (prior.requestHash !== requestHash) throw fail('Request ID belongs to another preparation', 409); return prior; }
    const current = await previewTaxReturnEvidence(orgId, selected);
    if (input.fingerprint !== current.fingerprint) throw fail('Source evidence changed; preview again before preparing the package', 409);
    const previous: any = await TaxReturnPreparation.findOne({ orgId, ...selected }).sort({ revision: -1 }).session(session);
    if ((input.previousId || '') !== (previous ? String(previous._id) : '')) throw fail('Another preparation was saved; refresh history', 409);
    return new TaxReturnPreparation({ orgId, actorId, ...selected, requestId: input.requestId, requestHash, revision: (previous?.revision || 0) + 1,
      fingerprint: current.fingerprint, package: current.package, evidence, reason }).save({ session });
  });
}
export async function recordTaxFilingEvidence(orgId: string, actorId: string, input: any) {
  const selected = selection(input), evidence = text(input.evidence, 'external filing/record-correction evidence'), reason = text(input.reason, 'recording reason'); text(input.requestId, 'stable request ID', 100);
  if (!['RecordAcknowledgement', 'CorrectRecord', 'WithdrawRecord'].includes(input.action)) throw fail('Select the actual external acknowledgement or record correction');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const requestHash = hash(input), prior = await TaxFilingEvidence.findOne({ orgId, requestId: input.requestId }).session(session);
    if (prior) { if (prior.requestHash !== requestHash) throw fail('Request ID belongs to another filing record', 409); return prior; }
    const previous: any = await TaxFilingEvidence.findOne({ orgId, ...selected }).sort({ revision: -1 }).session(session);
    if ((input.previousId || '') !== (previous ? String(previous._id) : '')) throw fail('Filing evidence changed; refresh before correcting it', 409);
    if (input.action !== 'RecordAcknowledgement' && !previous) throw fail('Select an existing recorded acknowledgement to correct');
    if (input.action === 'RecordAcknowledgement' && previous && previous.action !== 'WithdrawRecord') throw fail('Correct the existing acknowledgement rather than recording a second filing', 409);
    if (!mongoose.isValidObjectId(input.preparationId)) throw fail('Select a saved preparation evidence package');
    const preparation: any = await TaxReturnPreparation.findOne({ orgId, _id: input.preparationId, ...selected }).session(session);
    if (!preparation) throw fail('Preparation evidence does not belong to this registration/period/return');
    const arn = input.action === 'WithdrawRecord' ? previous.arn : text(input.arn, 'external ARN', 100);
    if (input.action !== 'WithdrawRecord' && (typeof input.filedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(input.filedDate))) throw fail('Provide the actual external filing time in UTC ISO format');
    const filedDate = input.action === 'WithdrawRecord' ? previous.filedDate : new Date(input.filedDate);
    if (!filedDate || !Number.isFinite(+filedDate) || filedDate > new Date()) throw fail('Enter the actual external filing date on or before today');
    if (input.action !== 'WithdrawRecord' && filedDate.toISOString().slice(0, 10) !== input.filedDate.slice(0, 10)) throw fail('Provide a valid actual external filing date');
    const activeRecords = await TaxFilingEvidence.aggregate([{ $match: { orgId } }, { $sort: { revision: -1 } },
      { $group: { _id: { gstin: '$gstin', period: '$period', returnType: '$returnType' }, latest: { $first: '$$ROOT' } } },
      { $match: { 'latest.arn': arn, 'latest.action': { $ne: 'WithdrawRecord' } } }]).session(session);
    if (activeRecords.some((row: any) => row.latest.gstin !== selected.gstin || row.latest.period !== selected.period || row.latest.returnType !== selected.returnType)) throw fail('This ARN is already linked to different active filing details', 409);
    return new TaxFilingEvidence({ orgId, actorId, ...selected, action: input.action, arn, filedDate, preparationId: String(preparation._id),
      requestId: input.requestId, requestHash, previousId: previous ? String(previous._id) : undefined, revision: (previous?.revision || 0) + 1, evidence, reason }).save({ session });
  });
}
