import { Router } from 'express';
import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { Tax } from '../models/Tax';
import { createTaxMaster, archiveTaxMaster } from '../services/TaxMasterService';
import { listTaxRegistrations, saveTaxRegistration } from '../services/TaxRegistrationService';
import { lockAccountingState } from '../services/accountingState';
import { CurrencyService } from '../services/currencyService';
const router = Router();
router.use(async (req, res, next) => {
  try {
    const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    const app = req.baseUrl.includes('/billing/') ? 'billing' : req.baseUrl.includes('/inventory/') ? 'inventory' : 'books';
    const action = req.method === 'GET' ? 'view' : req.method === 'DELETE' ? 'delete' : 'create';
    if (!orgId || !actor || !workspaceHasProduct(req, app === 'books' ? 'accounts' : app)
      || !actor.isAdmin && ((actor.permissions.apps as any)?.[app] !== true || (actor.permissions.settings as any)?.source_taxes?.[action] !== true)) return res.status(403).json({ message: 'Active source product and explicit shared Source tax setup permission are required' });
    res.locals.taxOrgId = orgId; res.locals.taxActorId = actor.id; next();
  } catch (error) { next(error); }
});
router.get('/', async (_req, res, next) => {
  try {
    const orgId = res.locals.taxOrgId;
    const [taxes, accounts, registrations, currency] = await Promise.all([
      Tax.find({ orgId }).sort({ name: 1 }).lean(),
      ChartOfAccount.find({ orgId, status: 'Active', accountType: { $in: ['Other Current Asset', 'Other Current Liability', 'Other Liability'] } }).select('accountName accountType currency').sort({ accountName: 1 }).lean(),
      listTaxRegistrations(orgId), CurrencyService.getBaseCurrency(orgId)
    ]);
    res.json({ data: { taxes, accounts, ...registrations, currency } });
  } catch (error) { next(error); }
});
router.post('/accounts', async (req, res, next) => {
  try {
    const input = req.body, orgId = res.locals.taxOrgId, actorId = res.locals.taxActorId;
    if (typeof input.requestId !== 'string' || !/^[\w-]{1,100}$/.test(input.requestId) || typeof input.name !== 'string' || !input.name.trim() || input.name.length > 150 || !['Other Current Asset', 'Other Current Liability', 'Other Liability'].includes(input.accountType)) return res.status(400).json({ message: 'Enter actual account name/type and a stable request ID' });
    const data = await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const audit = mongoose.connection.collection('sourcetaxaccountaudit'), requestHash = createHash('sha256').update(JSON.stringify({ name: input.name.trim(), accountType: input.accountType })).digest('hex');
      const previous = await audit.findOne({ orgId, requestId: input.requestId }, { session });
      if (previous) { if (previous.requestHash !== requestHash) throw Object.assign(new Error('Request ID belongs to another tax account'), { statusCode: 409 }); return ChartOfAccount.findOne({ orgId, _id: previous.accountId }).session(session); }
      if (await ChartOfAccount.exists({ orgId, accountName: input.name.trim() }).session(session)) throw Object.assign(new Error('This account name already exists; select the actual saved account'), { statusCode: 409 });
      const record = await new ChartOfAccount({ orgId, accountName: input.name.trim(), accountType: input.accountType, currency: await CurrencyService.getBaseCurrency(orgId), status: 'Active', isSystemAccount: false }).save({ session });
      await audit.insertOne({ orgId, actorId, requestId: input.requestId, requestHash, accountId: record._id, date: new Date() }, { session });
      return record;
    });
    res.status(201).json({ data });
  } catch (error) { next(error); }
});
router.post('/taxes', async (req, res, next) => { try { res.status(201).json({ data: await createTaxMaster(res.locals.taxOrgId, res.locals.taxActorId, 'Tax', req.body) }); } catch (error) { next(error); } });
router.delete('/taxes/:id', async (req, res, next) => { try { res.json({ data: await archiveTaxMaster(res.locals.taxOrgId, res.locals.taxActorId, 'Tax', String(req.params.id)) }); } catch (error) { next(error); } });
router.post('/registrations', async (req, res, next) => { try { res.status(201).json({ data: await saveTaxRegistration(res.locals.taxOrgId, res.locals.taxActorId, req.body) }); } catch (error) { next(error); } });
export default router;
