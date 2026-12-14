import type { Request, Response, NextFunction } from 'express';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { previewOpeningBalances, postOpeningBalances } from '../services/OpeningBalanceReconciliation';
import { previewInvoiceBackfill, backfillInvoices } from '../services/InvoiceBackfillService';
import { previewHistoricalPostings, backfillHistoricalPostings, type HistoricalPostingKind } from '../services/HistoricalPostingService';
import { previewMatchedBillRecovery, recoverMatchedBillPosting } from '../services/MatchedBillPostingRecovery';
import { previewManagedCreditRecovery, recoverManagedCreditPosting } from '../services/ManagedCreditPostingRecovery';
import Journal from '../models/Journal';
import { paginationMeta } from '../../../core/http/apiResponse';

export async function listOpeningBalances(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId } = await access(req, false);
    const limit = 100;
    const page = Number(req.query.page || 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000) {
      throw Object.assign(new Error('Enter a valid opening reconciliation page.'), { statusCode: 400 });
    }
    const filter = { orgId, reconciliationKey: { $exists: true, $ne: '' } };
    const [data, total] = await Promise.all([
      Journal.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Journal.countDocuments(filter)
    ]);
    res.json({ success: true, data, meta: paginationMeta(page, limit, total) });
  } catch (error) { next(error); }
}

async function access(req: Request, publish: boolean) {
  const orgId = resolveStrictOrgId(req);
  const actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  if (!orgId || !actor) throw Object.assign(new Error('An authenticated workspace is required.'), { statusCode: 401 });
  const permissions = actor.permissions.books?.accountant;
  const allowed = actor.isAdmin || (publish
    ? permissions?.chart_of_accounts?.edit && permissions?.manual_journals?.create && permissions?.manual_journals?.approve
    : permissions?.chart_of_accounts?.view && permissions?.manual_journals?.view);
  if (!allowed) throw Object.assign(new Error('Books accounting permission is required for this reconciliation action.'), { statusCode: 403 });
  return { orgId, actor };
}

export async function previewOpeningBalance(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId } = await access(req, false);
    res.json({ success: true, data: await previewOpeningBalances(orgId, req.body) });
  } catch (error) { next(error); }
}

export async function applyOpeningBalance(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId, actor } = await access(req, true);
    res.json({ success: true, data: await postOpeningBalances(orgId, req.body, actor.id) });
  } catch (error) { next(error); }
}

export async function previewHistoricalInvoices(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId } = await access(req, false);
    res.json({ success: true, data: await previewInvoiceBackfill(orgId, typeof req.query.cursor === 'string' ? req.query.cursor : undefined) });
  } catch (error) { next(error); }
}

export async function applyHistoricalInvoices(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId } = await access(req, true);
    res.json({ success: true, data: await backfillInvoices(orgId, req.body.ids, req.body.accounts, req.body.versions) });
  } catch (error) { next(error); }
}

export function historicalPostingHandlers(kind: HistoricalPostingKind) {
  return {
    preview: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { orgId } = await access(req, false);
        res.json({ success: true, data: await previewHistoricalPostings(orgId, kind, typeof req.query.cursor === 'string' ? req.query.cursor : undefined) });
      } catch (error) { next(error); }
    },
    apply: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { orgId } = await access(req, true);
        res.json({ success: true, data: await backfillHistoricalPostings(orgId, kind, req.body.ids, req.body.accounts, req.body.versions) });
      } catch (error) { next(error); }
    }
  };
}

export async function previewBillRecovery(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId } = await access(req, false);
    res.json({ success: true, data: await previewMatchedBillRecovery(orgId, String(req.params.id)) });
  } catch (error) { next(error); }
}

export async function applyBillRecovery(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId } = await access(req, true);
    res.json({ success: true, data: await recoverMatchedBillPosting(orgId, String(req.params.id), req.body.version) });
  } catch (error) { next(error); }
}

export async function previewVendorCreditRecovery(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId } = await access(req, false);
    res.json({ success: true, data: await previewManagedCreditRecovery(orgId, String(req.params.id)) });
  } catch (error) { next(error); }
}

export async function applyVendorCreditRecovery(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId } = await access(req, true);
    res.json({ success: true, data: await recoverManagedCreditPosting(orgId, String(req.params.id), req.body.version) });
  } catch (error) { next(error); }
}
