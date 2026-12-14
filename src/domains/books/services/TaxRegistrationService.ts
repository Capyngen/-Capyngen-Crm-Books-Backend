import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import Branch from '../models/Branch';
import { lockAccountingState } from './accountingState';
const fail = (message: string, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const schema = new mongoose.Schema({ orgId: { type: String, required: true }, gstin: String, legalName: String, registrationType: String,
  branchId: String, effectiveFrom: Date, effectiveUntil: Date, revision: Number, previousId: String, actorId: String,
  requestId: String, requestHash: String, evidence: String, reason: String }, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
schema.index({ orgId: 1, gstin: 1, revision: 1 }, { unique: true });
export const TaxRegistration = mongoose.models.TaxRegistration || mongoose.model('TaxRegistration', schema);
const actualDate = (value: unknown) => { if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) throw fail('Provide actual registration dates YYYY-MM-DD'); return new Date(value); };
export async function saveTaxRegistration(orgId: string, actorId: string, input: any) {
  if (!input || typeof input.gstin !== 'string' || !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(input.gstin)) throw fail('Provide an actual GSTIN in the prescribed structure');
  for (const key of ['requestId', 'legalName', 'registrationType', 'evidence', 'reason']) if (typeof input[key] !== 'string' || !input[key].trim() || input[key].length > (key === 'requestId' ? 100 : 1000)) throw fail('Provide actual ' + key);
  if (!['Regular', 'Composition', 'SEZ', 'ISD', 'Other'].includes(input.registrationType)) throw fail('Select the actual registered taxpayer classification');
  const effectiveFrom = actualDate(input.effectiveFrom), effectiveUntil = input.effectiveUntil ? actualDate(input.effectiveUntil) : undefined;
  if (effectiveUntil && effectiveUntil < effectiveFrom) throw fail('Registration end date precedes its start');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const prior = await TaxRegistration.findOne({ orgId, requestId: input.requestId }).session(session);
    if (prior) { if (prior.requestHash !== requestHash) throw fail('Request ID belongs to different registration details', 409); return prior; }
    if (input.branchId) {
      if (!mongoose.isValidObjectId(input.branchId)) throw fail('Select an actual workspace branch');
      const branch = await Branch.findOne({ orgId, _id: input.branchId, isActive: true }).session(session);
      if (!branch || branch.gstin && branch.gstin !== input.gstin) throw fail('Branch GSTIN must agree with this registration');
    }
    const previous = await TaxRegistration.findOne({ orgId, gstin: input.gstin }).sort({ revision: -1 }).session(session);
    if ((input.previousId || '') !== (previous ? String(previous._id) : '')) throw fail('Registration changed; refresh before adding its revision', 409);
    return new TaxRegistration({ orgId, actorId, requestId: input.requestId, requestHash, gstin: input.gstin, legalName: input.legalName.trim(),
      registrationType: input.registrationType, branchId: input.branchId || undefined, effectiveFrom, effectiveUntil,
      revision: (previous?.revision || 0) + 1, previousId: previous ? String(previous._id) : undefined, evidence: input.evidence.trim(), reason: input.reason.trim() }).save({ session });
  });
}
export async function listTaxRegistrations(orgId: string) {
  const [registrations, branches] = await Promise.all([
    TaxRegistration.find({ orgId }).sort({ gstin: 1, revision: -1 }).lean(),
    Branch.find({ orgId, isActive: true }).select('branchName branchCode gstin').sort({ branchName: 1 }).lean()
  ]);
  return { registrations, branches };
}
export async function requireTaxRegistration(orgId: string, gstin: string, documentDate: Date, session?: mongoose.ClientSession) {
  if (typeof gstin !== 'string' || !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin) || !Number.isFinite(+documentDate)) throw fail('Provide the actual registration GSTIN and source date');
  const current = await TaxRegistration.findOne({ orgId, gstin }).sort({ revision: -1 }).session(session || null).lean() as any;
  const day = documentDate.toISOString().slice(0, 10);
  if (!current || day < new Date(current.effectiveFrom).toISOString().slice(0, 10) || current.effectiveUntil && day > new Date(current.effectiveUntil).toISOString().slice(0, 10)) throw fail('Configure this workspace GST registration and its actual validity for the source date before recording tax evidence', 409);
  return current;
}
