import { sourceOptionQuery } from '../services/SourceOptionQuery';
import { previewCostCorrectionGraph, createCostCorrection, applyCostCorrection, deleteCostCorrectionDraft } from '../services/InventoryCostCorrectionService';
import InventoryCostCorrection from '../models/InventoryCostCorrection';
import InventoryCostLayer from '../models/InventoryCostLayer';
import LandedCost from '../models/LandedCost';
import { previewStockAccountingSources, postStockSourceAccounting, reverseStockSourceAccounting } from '../services/StockSourceAccountingService';
import type { Request, Response, NextFunction } from 'express';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { getEntitlementsByProduct, workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { hasEntitledFeature } from '../../../core/middlewares/hrmsAuth';
import { previewStockLedgerReconciliation, recordStockReconciliationReview } from '../services/StockLedgerReconciliationService';
import { previewReturnCostAccounting, postReturnCostAccounting, reverseReturnCostAccounting } from '../services/ReturnCostAccountingService';

export async function inventoryFinanceAccess(req: Request, action: 'view' | 'create' | 'approve' | 'delete') {
  const orgId = String((req as any).org?._id || '');
  const actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  const fail = () => Object.assign(new Error('Active Books and Inventory, and explicit stock/accounting permissions are required'), { statusCode: 403 });
  if (!actor || !workspaceHasProduct(req, 'accounts') || !workspaceHasProduct(req, 'inventory')) throw fail();
  const apps = actor.permissions.apps as unknown as Record<string, unknown> | undefined;
  if (!actor.isAdmin && (apps?.books !== true || apps?.inventory !== true || actor.permissions.books?.accountant?.manual_journals?.[action] !== true || actor.permissions.inventory?.items?.items?.[action] !== true)) throw fail();
  const subdomain = (req as any).tenant?.company?.subdomain;
  if (!subdomain) throw fail();
  const result = await getEntitlementsByProduct(subdomain, 'accounts', action === 'view');
  if (result.status !== 200 || result.data?.entitled !== true || result.data.subscription?.locked || String(result.data.company?.id) !== orgId || !hasEntitledFeature(result.data.features, 'accounts-accountant-manual-journals')) throw fail();
  return { orgId, actor };
}
export const getStockAccountingPreview = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId } = await inventoryFinanceAccess(req, 'view'); res.json({ success: true, data: await previewStockLedgerReconciliation(orgId) }); } catch (error) { next(error); }
};
export const saveStockAccountingReview = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await inventoryFinanceAccess(req, 'approve'); res.json({ success: true, data: await recordStockReconciliationReview(orgId, actor.id, req.body) }); } catch (error) { next(error); }
};
export const getReturnAccountingPreview = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId } = await inventoryFinanceAccess(req, 'view'); res.json({ success: true, data: await previewReturnCostAccounting(orgId, String(req.params.returnId)) }); } catch (error) { next(error); }
};
export const saveReturnAccounting = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await inventoryFinanceAccess(req, 'approve'); res.json({ success: true, data: await postReturnCostAccounting(orgId, String(req.params.returnId), actor.id, req.body) }); } catch (error) { next(error); }
};
export const reverseReturnAccounting = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await inventoryFinanceAccess(req, 'approve'); res.json({ success: true, data: await reverseReturnCostAccounting(orgId, String(req.params.returnId), String(req.params.id), actor.id, req.body.reason) }); } catch (error) { next(error); }
};

export const getStockSourceOptions = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId } = await inventoryFinanceAccess(req, 'view'); res.json({ success: true, data: await previewStockAccountingSources(orgId, req.query) }); } catch (error) { next(error); }
};
export const saveStockSourceAccounting = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await inventoryFinanceAccess(req, 'approve'); res.json({ success: true, data: await postStockSourceAccounting(orgId, actor.id, req.body) }); } catch (error) { next(error); }
};

export const reverseStockSource = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await inventoryFinanceAccess(req, 'approve'); res.json({ success: true, data: await reverseStockSourceAccounting(orgId, String(req.params.id), actor.id, req.body.reason) }); } catch (error) { next(error); }
};

export const getCostCorrectionOptions = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId } = await inventoryFinanceAccess(req, 'view');
    const query = sourceOptionQuery(req.query);
    const [roots, corrections, landedCosts] = await Promise.all([InventoryCostLayer.find({ orgId, ...query.filter(['sourceId', 'sourceType']) }).select('sourceId sourceType itemId currency quantity remainingQty originalValueMinor').sort({ date: -1, _id: -1 }).skip(query.skip).limit(101).lean(), InventoryCostCorrection.find({ orgId }).sort({ createdAt: -1 }).lean(), LandedCost.find({ orgId, status: 'Applied', postingId: { $exists: true } }).select('landedCostNumber items totalCharges currency').lean()]);
    res.json({ success: true, data: { roots: roots.slice(0, 100), corrections, landedCosts, pagination: { page: query.page, hasMore: roots.length > 100 } } });
  } catch (error) { next(error); }
};
export const getCostCorrectionGraph = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId } = await inventoryFinanceAccess(req, 'view');
    const roots = typeof req.query.roots === 'string' ? req.query.roots.split(',') : [];
    res.json({ success: true, data: await previewCostCorrectionGraph(orgId, roots) });
  } catch (error) { next(error); }
};
export const saveCostCorrection = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await inventoryFinanceAccess(req, 'create'); res.status(201).json({ success: true, data: await createCostCorrection(orgId, actor.id, req.body) }); } catch (error) { next(error); }
};
export const approveCostCorrection = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await inventoryFinanceAccess(req, 'approve'); res.json({ success: true, data: await applyCostCorrection(orgId, String(req.params.id), actor.id) }); } catch (error) { next(error); }
};

export const removeCostCorrectionDraft = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await inventoryFinanceAccess(req, 'delete'); res.json({ success: true, data: await deleteCostCorrectionDraft(orgId, String(req.params.id), actor.id) }); } catch (error) { next(error); }
};
