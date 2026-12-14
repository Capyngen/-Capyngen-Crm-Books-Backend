import InventoryChargeSource from '../models/InventoryChargeSource';
import Vendor from '../models/Vendor';
import { CurrencyService } from '../../books/services/currencyService';
import { createInventoryChargeSource, voidInventoryChargeSource } from '../services/InventoryChargeSourceService';
import { workspaceHasProduct, getEntitlementsByProduct } from '../../../core/middlewares/entitlements';
import { hasEntitledFeature } from '../../../core/middlewares/hrmsAuth';
import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import LandedCost from '../models/LandedCost';
import InventoryCostLayer from '../models/InventoryCostLayer';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { createLandedCostDraft, applyLandedCostDraft, reverseLandedCost, adoptOperationalLandedCost, sourceBudget } from '../services/LandedCostService';
import LedgerEntry from '../../books/models/LedgerEntry';
import Bill from '../models/Bill';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';


function sourcePage(req: Request) {
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) throw Object.assign(new Error('Enter a valid source page'), { statusCode: 400 });
  return { page, skip: (page - 1) * 100 };
}

export async function landedCostAccess(req: Request, action: string) {
  const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  if (!orgId || !actor) throw Object.assign(new Error('Authenticated workspace is required'), { statusCode: 401 });
  const product = /\/api\/v1\/(books|billing|inventory)\b/.exec(req.baseUrl)?.[1] || 'books';
  if (!actor.isAdmin && actor.permissions[product]?.[product === 'inventory' ? 'warehousing' : 'inventory']?.landed_costs?.[action] !== true)
    throw Object.assign(new Error('Landed cost ' + action + ' permission is required'), { statusCode: 403 });
  return { orgId, actor };
}
export const getLandedCosts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await landedCostAccess(req, 'view');
    const docs = await LandedCost.find(buildTenantFilter(req)).populate({ path: 'items.item', match: buildTenantFilter(req), select: 'name sku unit' }).sort({ createdAt: -1, _id: -1 });
    res.json({ success: true, data: docs });
  } catch (error) { next(error); }
};
export const getLandedCostById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await landedCostAccess(req, 'view');
    const doc = await LandedCost.findOne(scopedIdFilter(String(req.params.id), req)).populate({ path: 'items.item', match: buildTenantFilter(req), select: 'name sku unit' });
    if (!doc) return res.status(404).json({ success: false, message: 'Landed cost not found' });
    res.json({ success: true, data: doc });
  } catch (error) { next(error); }
};
export const getLandedCostLayers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await landedCostAccess(req, 'view');
    const { page, skip } = sourcePage(req);
    const layers = await InventoryCostLayer.find({ orgId, custody: { $nin: ['Transit', 'Quarantine'] } }).populate({ path: 'itemId', match: buildTenantFilter(req), select: 'name sku' }).sort({ date: -1, _id: -1 }).skip(skip).limit(101);
    res.json({ success: true, data: layers.slice(0, 100), pagination: { page, hasMore: layers.length > 100 } });
  } catch (error) { next(error); }
};
export const getLandedCostSources = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await landedCostAccess(req, 'view');
    const { page, skip } = sourcePage(req);
    const canUseBills = await allowsChargeBills(req, orgId, actor);
    const operationalPage = await InventoryChargeSource.find({ orgId, status: 'Active' }).sort({ date: -1, _id: -1 }).skip(skip).limit(101).lean();
    const operational = operationalPage.slice(0, 100);
    const allocated = await LandedCost.find({ orgId, sourceMode: 'Operational', status: 'Applied' }).select('chargeSourceId totalCharges').lean();
    const production = await mongoose.connection.collection('inventoryassemblies').find({ orgId, reversal: { $exists: false }, 'overheads.chargeSourceId': { $in: operational.map(row => String(row._id)) } }).toArray();
    const operationalRows = operational.flatMap(source => {
      const used = allocated.filter(doc => String(doc.chargeSourceId) === String(source._id)).reduce((sum, doc) => sum + Math.round(doc.totalCharges * 100), 0) + production.flatMap(row => row.overheads || []).filter(row => row.chargeSourceId === String(source._id)).reduce((sum, row) => sum + row.valueMinor, 0);
      return source.amountMinor > used ? [{ sourceMode: 'Operational', chargeSourceId: String(source._id), billNumber: source.reference,
        accountName: 'Operational charge', currency: source.currency, availableAmount: (source.amountMinor - used) / 100 }] : [];
    });
    if (!canUseBills) return res.json({ success: true, data: operationalRows, pagination: { page, hasMore: operationalPage.length > 100 }, capabilities: { canUseBills: false } });
    const postingPage = await LedgerEntry.find({ orgId, status: 'Posted', transactionType: 'Bill' }).sort({ date: -1, _id: -1 }).skip(skip).limit(101).lean();
    const postings = postingPage.slice(0, 100);
    const bills = await Bill.find({ ...buildTenantFilter(req), _id: { $in: postings.map(posting => posting.transactionId).filter(id => mongoose.isValidObjectId(id)) }, status: { $in: ['Open', 'Partially Paid', 'Paid'] } }).lean();
    const accounts = await ChartOfAccount.find({ orgId, status: 'Active' }).lean();
    const applied = await LandedCost.find({ orgId, status: 'Applied' }).lean();
    const rows: any[] = [...operationalRows];
    for (const bill of bills) {
      const posting = postings.find(entry => entry.transactionId === String(bill._id));
      if (!posting?.currency) continue;
      for (const account of accounts.filter(entry => /expense|cost.*goods|clearing|other current asset/i.test(entry.accountType))) {
        const valueMinor = posting.lines.filter(line => [String(account._id), account.accountName].includes(String(line.accountId)))
          .reduce((sum, line) => sum + Math.round((line.debit - line.credit) * 100), 0);
        const usedMinor = applied.filter(doc => String(doc.billId) === String(bill._id) && String(doc.clearingAccountId) === String(account._id))
          .reduce((sum, doc) => sum + Math.round(doc.totalCharges * 100), 0);
        const availableMinor = await sourceBudget(orgId, String(bill._id), String(account._id), posting.currency);
        if (availableMinor > 0) rows.push({ sourceMode: 'Bill', billId: String(bill._id), billNumber: bill.billNumber, accountId: String(account._id),
          accountName: account.accountName, currency: posting.currency, availableAmount: availableMinor / 100 });
      }
    }
    res.json({ success: true, data: rows, pagination: { page, hasMore: operationalPage.length > 100 || postingPage.length > 100 }, capabilities: { canUseBills } });
  } catch (error) { next(error); }
};
export const createLandedCost = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await landedCostAccess(req, 'create');
    if (req.body?.sourceMode !== 'Operational' && !await allowsChargeBills(req, orgId, actor)) throw Object.assign(new Error('Active Books, bill feature and bill view permission are required'), { statusCode: 403 });
    res.status(201).json({ success: true, data: await createLandedCostDraft(orgId, actor.id, req.body) }); }
  catch (error) { next(error); }
};
export const applyLandedCost = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await landedCostAccess(req, 'approve');
    const draft = await LandedCost.findOne(scopedIdFilter(String(req.params.id), orgId)).lean();
    if (draft?.sourceMode !== 'Operational' && !await allowsChargeBills(req, orgId, actor)) throw Object.assign(new Error('Active Books and bill access are required for a bill-backed allocation'), { statusCode: 403 });
    res.json({ success: true, data: await applyLandedCostDraft(orgId, String(req.params.id), actor.id) }); }
  catch (error) { next(error); }
};
export const reverseLandedCostAllocation = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await landedCostAccess(req, 'approve');
    const allocation = await LandedCost.findOne(scopedIdFilter(String(req.params.id), orgId)).lean();
    if (allocation?.postingId && !await allowsChargeBills(req, orgId, actor)) throw Object.assign(new Error('Restore Books access before reversing a posted financial allocation'), { statusCode: 403 });
    res.json({ success: true,
    data: await reverseLandedCost(orgId, String(req.params.id), actor.id, req.body.reason, new Date(req.body.date)) }); }
  catch (error) { next(error); }
};
export const deleteLandedCost = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await landedCostAccess(req, 'delete');
    const doc = await LandedCost.findOneAndDelete({ ...scopedIdFilter(String(req.params.id), req), status: 'Draft' });
    if (!doc) return res.status(409).json({ success: false, message: 'Only an available unposted draft can be deleted' });
    res.json({ success: true, data: {} });
  } catch (error) { next(error); }
};

async function allowsChargeBills(req: Request, orgId: string, actor: NonNullable<Awaited<ReturnType<typeof getWorkspaceActor>>>) {
  if (!workspaceHasProduct(req, 'accounts')) return false;
  const apps = actor.permissions.apps as unknown as Record<string, unknown> | undefined;
  if (!actor.isAdmin && (apps?.books !== true || actor.permissions.books?.purchases?.bills?.view !== true)) return false;
  const subdomain = (req as any).tenant?.company?.subdomain;
  if (!subdomain) return false;
  const entitlement = await getEntitlementsByProduct(subdomain, 'accounts', false);
  return entitlement.status === 200 && entitlement.data?.entitled === true && !entitlement.data.subscription?.locked &&
    String(entitlement.data.company?.id) === orgId && hasEntitledFeature(entitlement.data.features, 'accounts-purchases-bills');
}
export const getOperationalChargeOptions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await landedCostAccess(req, 'create');
    const product = req.baseUrl.includes('/inventory') && !req.baseUrl.includes('/books') ? 'inventory' : 'books';
    const canViewVendors = actor.isAdmin || actor.permissions[product]?.purchases?.vendors?.view === true;
    const { page, skip } = sourcePage(req);
    const vendorPage = canViewVendors ? await Vendor.find({ ...buildTenantFilter(req), isActive: { $ne: false } }).select('displayName companyName').sort({ _id: -1 }).skip(skip).limit(101).lean() : [];
    const sourceRows = await InventoryChargeSource.find({ orgId }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(101).lean();
    const vendors = vendorPage.slice(0, 100), sources = sourceRows.slice(0, 100);
    res.json({ success: true, data: { currency: await CurrencyService.getBaseCurrency(orgId), vendors, sources, canViewVendors }, pagination: { page, hasMore: vendorPage.length > 100 || sourceRows.length > 100 } });
  } catch (error) { next(error); }
};
export const createOperationalCharge = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await landedCostAccess(req, 'create');
    res.status(201).json({ success: true, data: await createInventoryChargeSource(orgId, actor.id, req.body) });
  } catch (error) { next(error); }
};
export const voidOperationalCharge = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await landedCostAccess(req, 'approve');
    res.json({ success: true, data: await voidInventoryChargeSource(orgId, String(req.params.id), actor.id, req.body.reason) });
  } catch (error) { next(error); }
};
export const adoptOperationalAllocation = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await landedCostAccess(req, 'approve');
    if (!await allowsChargeBills(req, orgId, actor)) throw Object.assign(new Error('Active Books, bill feature and explicit bill view access are required'), { statusCode: 403 });
    res.json({ success: true, data: await adoptOperationalLandedCost(orgId, String(req.params.id), actor.id, req.body) });
  } catch (error) { next(error); }
};

export const previewOperationalAdoption = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await landedCostAccess(req, 'view');
    if (!await allowsChargeBills(req, orgId, actor)) throw Object.assign(new Error('Active Books and bill view access are required'), { statusCode: 403 });
    const doc = await LandedCost.findOne({ ...scopedIdFilter(String(req.params.id), orgId), sourceMode: 'Operational', status: 'Applied', postingId: { $exists: false } });
    if (!doc) return res.status(404).json({ success: false, message: 'Pending operational allocation not found' });
    const { previewCostCorrectionGraph } = await import('../services/InventoryCostCorrectionService');
    res.json({ success: true, data: await previewCostCorrectionGraph(orgId, doc.items.map((line: any) => String(line.costLayerId))) });
  } catch (error) { next(error); }
};
