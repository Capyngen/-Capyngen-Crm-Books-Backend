import mongoose from 'mongoose';
const schema = new mongoose.Schema({ orgId: { type: String, required: true }, gstin: String, period: String, returnType: String,
  revision: Number, previousId: String, action: String, arn: String, filedDate: Date, preparationId: String,
  requestId: String, requestHash: String, actorId: String, reason: String, evidence: String }, { timestamps: true });
schema.index({ orgId: 1, requestId: 1 }, { unique: true });
schema.index({ orgId: 1, gstin: 1, period: 1, returnType: 1, revision: 1 }, { unique: true });
export const TaxFilingEvidence = mongoose.models.TaxFilingEvidence || mongoose.model('TaxFilingEvidence', schema);
export async function assertTaxPeriodUnacknowledged(orgId: string, gstin: string, period: string, returnType: string, session?: mongoose.ClientSession) {
  const latest = await TaxFilingEvidence.findOne({ orgId, gstin, period, returnType }).sort({ revision: -1 }).session(session || null).lean() as any;
  if (latest && latest.action !== 'WithdrawRecord') throw Object.assign(new Error('External filing acknowledgement is recorded for this registration and period. Resolve the filed-period amendment/correction through its evidenced workflow.'), { statusCode: 409 });
}
