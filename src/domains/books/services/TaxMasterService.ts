import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { Tax } from '../models/Tax';
import { WithholdingTax } from '../models/WithholdingTax';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { lockAccountingState } from './accountingState';
const fail = (message: string, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const name = (value: unknown, field: string) => { if (typeof value !== 'string' || !value.trim() || value.length > 150) throw fail('Enter the actual ' + field); return value.trim(); };
const rate = (value: unknown) => { if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 1000000)) || Math.abs(value * 1000000 - Math.round(value * 1000000)) > 1e-5) throw fail('Enter an explicit nonnegative percentage with up to six decimals'); return value; };
export async function createTaxMaster(orgId: string, actorId: string, kind: 'Tax' | 'Withholding', input: any) {
  if (!orgId || !actorId) throw fail('Verified workspace actor is required', 401);
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => ['_id', 'id', 'orgId', 'companyId', 'isActive', 'totalRate', 'createdAt', 'updatedAt'].includes(key) || key.startsWith('$') || key.includes('.'))) throw fail('Provide actual tax fields without identity or calculated values');
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    if (typeof input.requestId !== 'string' || !/^[\w-]{1,100}$/.test(input.requestId)) throw fail('A stable tax-configuration request ID is required');
    const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const previous = await mongoose.connection.collection('taxmasteraudit').findOne({ orgId, requestId: input.requestId, action: 'Created' }, { session });
    if (previous) { if (previous.kind !== kind || previous.requestHash !== requestHash) throw fail('Tax configuration request ID belongs to different details', 409); return previous.kind === 'Tax' ? Tax.findOne({ _id: previous.sourceId, orgId }).session(session) : WithholdingTax.findOne({ _id: previous.sourceId, orgId }).session(session); }
    const regime = name(input.regime, 'tax regime'); let doc;
    const account = async (id: unknown, withholding = false, allowedTypes?: string[]) => {
      if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) throw fail('Select an actual saved tax ledger account');
      const found = await ChartOfAccount.findOne({ _id: id, orgId, status: 'Active', accountType: { $in: allowedTypes || (withholding ? ['Other Current Liability', 'Other Liability', 'Other Current Asset'] : ['Other Current Liability', 'Other Liability', 'Other Current Asset']) } }).session(session);
      if (!found) throw fail('Select an active tax asset/liability account in this workspace'); return found._id;
    };
    if (kind === 'Tax') {
      if (input.taxSystem !== undefined && !['GST', 'Other'].includes(input.taxSystem)) throw fail('Select the actual tax system');
      const title = name(input.name, 'tax name');
      if (!['Sales', 'Purchase', 'Both'].includes(input.taxType) || !Array.isArray(input.components) || !input.components.length || input.components.length > 20) throw fail('Select tax use and explicit components');
      const components = [], seen = new Set<string>(); let totalRate = 0;
      for (const row of input.components) {
        if (!row || typeof row !== 'object') throw fail('Provide actual tax component details');
        const title = name(row.name, 'component name'), percentage = rate(row.rate);
        if (seen.has(title.toLowerCase()) || typeof row.isCompound !== 'boolean') throw fail('Select each component once and explicitly identify compound calculation');
        seen.add(title.toLowerCase());
        totalRate += row.isCompound ? (100 + totalRate) * percentage / 100 : percentage;
        if (input.taxSystem === 'GST' && !['igst', 'cgst', 'sgst', 'utgst', 'cess'].includes(row.statutoryHead)) throw fail('Select the actual statutory head for every GST component');
        components.push({ name: title, rate: percentage, isCompound: row.isCompound, accountId: await account(row.accountId, false, input.taxType === 'Purchase' ? ['Other Current Asset'] : ['Other Current Liability', 'Other Liability']),
          statutoryHead: row.statutoryHead || undefined,
          purchaseAccountId: input.taxType === 'Both' ? await account(row.purchaseAccountId, false, ['Other Current Asset']) : undefined,
          rcmLiabilityAccountId: row.rcmLiabilityAccountId ? await account(row.rcmLiabilityAccountId, false, ['Other Current Liability', 'Other Liability']) : undefined });
      }
      if (!Number.isFinite(totalRate) || !Number.isSafeInteger(Math.round(totalRate * 1000000))) throw fail('Review the combined tax percentage');
      doc = await new Tax({ orgId, regime, taxSystem: input.taxSystem, name: title, taxType: input.taxType, components, totalRate: Number(totalRate.toFixed(6)), isActive: true }).save({ session });
    } else {
      if (!['TDS', 'TCS', 'Withholding'].includes(input.taxType) || typeof input.thresholdAmount !== 'number' || !Number.isFinite(input.thresholdAmount) || input.thresholdAmount < 0 || !Number.isSafeInteger(Math.round(input.thresholdAmount * 100)) || Math.abs(input.thresholdAmount * 100 - Math.round(input.thresholdAmount * 100)) > 1e-6) throw fail('Enter an explicit withholding type and reviewed threshold amount');
      const sectionCode = name(input.sectionCode, 'withholding section'), natureOfPayment = name(input.natureOfPayment, 'nature of payment');
      if (await WithholdingTax.exists({ orgId, regime, taxType: input.taxType, sectionCode, isActive: true }).session(session)) throw fail('An active rule already exists for this regime, type and section', 409);
      doc = await new WithholdingTax({ orgId, regime, taxType: input.taxType, sectionCode, natureOfPayment, rate: rate(input.rate), thresholdAmount: input.thresholdAmount, accountId: await account(input.accountId, true), isActive: true }).save({ session });
    }
    await mongoose.connection.collection('taxmasteraudit').insertOne({ orgId, actorId, kind, sourceId: String(doc._id), action: 'Created', requestId: input.requestId, requestHash, date: new Date(), snapshot: doc.toObject() }, { session });
    return doc;
  });
}
export async function archiveTaxMaster(orgId: string, actorId: string, kind: 'Tax' | 'Withholding', id: string) {
  if (!mongoose.isValidObjectId(id)) throw fail('Tax record not found', 404);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const model = kind === 'Tax' ? Tax : WithholdingTax;
    const record = await model.findOne({ _id: id, orgId }).session(session);
    if (!record) throw fail('Tax record not found in this workspace', 404);
    if (!record.isActive) return record;
    record.isActive = false; await record.save({ session });
    await mongoose.connection.collection('taxmasteraudit').insertOne({ orgId, actorId, kind, sourceId: id, action: 'Archived', date: new Date() }, { session });
    return record;
  });
}
