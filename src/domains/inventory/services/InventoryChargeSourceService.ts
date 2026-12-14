import mongoose, { type ClientSession } from 'mongoose';
import InventoryChargeSource from '../models/InventoryChargeSource';
import LandedCost from '../models/LandedCost';
import Vendor from '../models/Vendor';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { CurrencyService } from '../../books/services/currencyService';
import { lockAccountingState } from '../../books/services/accountingState';

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export async function operationalChargeBudget(orgId: string, id: string, currency: string, date: Date, session: ClientSession) {
  const source = await InventoryChargeSource.findOne({ _id: id, orgId, status: 'Active' }).session(session);
  if (!source || source.currency !== currency || source.date.toISOString().slice(0, 10) > date.toISOString().slice(0, 10))
    throw fail('Select an active charge source in the allocation currency dated on or before the allocation');
  const allocations = await LandedCost.find({ orgId, chargeSourceId: id, status: 'Applied' }).session(session);
  const assemblies = await mongoose.connection.collection('inventoryassemblies').find({ orgId, 'overheads.chargeSourceId': id, reversal: { $exists: false } }, { session }).toArray();
  const productionUsed = assemblies.flatMap(row => row.overheads || []).filter(row => row.chargeSourceId === id).reduce((sum, row) => sum + row.valueMinor, 0);
  return source.amountMinor - allocations.reduce((sum, row) => sum + Math.round(row.totalCharges * 100), 0) - productionUsed;
}
export async function createInventoryChargeSource(orgId: string, actorId: string, input: any) {
  if (!orgId || !actorId) throw fail('Verified workspace and actor are required', 401);
  const reference = typeof input.reference === 'string' ? input.reference.trim() : '';
  const evidenceReference = typeof input.evidenceReference === 'string' ? input.evidenceReference.trim() : '';
  const date = new Date(input.date), amountMinor = Math.round(input.amount * 100);
  if (!mongoose.isValidObjectId(input.vendorId) || !reference || reference.length > 150 || !evidenceReference || evidenceReference.length > 1000 ||
      !Number.isFinite(+date) || typeof input.amount !== 'number' || input.amount <= 0 || !Number.isSafeInteger(amountMinor) || Math.abs(input.amount * 100 - amountMinor) > 1e-6 ||
      typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200)
    throw fail('Enter supplier, reference, date, evidence reference, positive two-decimal amount and stable request ID', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const currency = await CurrencyService.getBaseCurrency(orgId);
    if (input.currency !== currency) throw fail('Record the actual charge in the configured company base currency; foreign charge conversion requires a saved exchange-rate snapshot');
    if (!await Vendor.exists(scopedIdFilter(input.vendorId, orgId)).session(session)) throw fail('Supplier not found in this workspace', 404);
    const previous = await InventoryChargeSource.findOne({ orgId, requestId: input.requestId }).session(session);
    if (previous) {
      if (String(previous.vendorId) !== input.vendorId || previous.reference !== reference || +previous.date !== +date || previous.amountMinor !== amountMinor || previous.currency !== currency || previous.evidenceReference !== evidenceReference)
        throw fail('This request ID belongs to a different operational charge');
      return previous;
    }
    const normalizedReference = reference.toUpperCase();
    if (await InventoryChargeSource.exists({ orgId, vendorId: input.vendorId, normalizedReference }).session(session)) throw fail('This supplier charge reference is already recorded');
    return new InventoryChargeSource({ orgId, requestId: input.requestId, vendorId: input.vendorId, reference, normalizedReference,
      date, currency, amountMinor, evidenceReference, createdBy: actorId }).save({ session });
  });
}
export async function voidInventoryChargeSource(orgId: string, id: string, actorId: string, reason: string) {
  if (!orgId || !actorId || typeof reason !== 'string' || !reason.trim() || reason.length > 500) throw fail('Verified actor and a correction reason are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const source = await InventoryChargeSource.findOne({ _id: id, orgId }).session(session);
    if (!source) throw fail('Charge source not found', 404);
    if (source.status === 'Voided') return source;
    if (await LandedCost.exists({ orgId, chargeSourceId: id, status: { $in: ['Draft', 'Applied'] } }).session(session)) throw fail('Delete allocation drafts and reverse applied allocations before voiding their source');
    if (await mongoose.connection.collection('inventoryassemblies').findOne({ orgId, 'overheads.chargeSourceId': id, reversal: { $exists: false } }, { session })) throw fail('Reverse linked production overhead allocation before voiding this source');
    source.status = 'Voided'; source.reversal = { date: new Date(), actorId, reason: reason.trim() };
    return source.save({ session });
  });
}
