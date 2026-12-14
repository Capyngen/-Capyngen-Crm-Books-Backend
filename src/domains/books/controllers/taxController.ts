import mongoose from 'mongoose';
import type { Request, Response, NextFunction } from 'express';
import { Tax } from '../models/Tax';
import { WithholdingTax } from '../models/WithholdingTax';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { createTaxMaster, archiveTaxMaster } from '../services/TaxMasterService';
import { getPagination, paginationMeta } from '../../../core/http/apiResponse';
const handler = (kind: 'Tax' | 'Withholding') => async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor) return res.status(401).json({ message: 'Verified workspace actor is required' });
    if (req.method === 'GET') {
      const { page, limit, skip } = getPagination(req.query as Record<string, unknown>), model = kind === 'Tax' ? Tax : WithholdingTax;
      const [data, count] = await Promise.all([model.find({ orgId }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(), model.countDocuments({ orgId })]);
      return res.json({ success: true, data, meta: paginationMeta(page, limit, count) });
    }
    const data = req.method === 'DELETE' ? await archiveTaxMaster(orgId, actor.id, kind, String(req.params.id)) : await createTaxMaster(orgId, actor.id, kind, req.body);
    res.status(req.method === 'POST' ? 201 : 200).json({ success: true, data });
  } catch (error) { if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) return res.status(409).json({ message: 'This tax configuration is already recorded in this workspace' }); next(error); }
};
export const getTaxes = handler('Tax');
export const createTax = handler('Tax');
export const deleteTax = handler('Tax');
export const getWithholdingTaxes = handler('Withholding');
export const createWithholdingTax = handler('Withholding');
export const deleteWithholdingTax = handler('Withholding');
export const getTaxAccounts = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req); if (!orgId) return res.status(401).json({ message: 'Verified workspace is required' });
    const data = await ChartOfAccount.find({ orgId, status: 'Active', accountType: { $in: ['Other Current Liability', 'Other Liability', 'Other Current Asset'] } }).select('accountName accountType').sort({ accountName: 1 }).lean();
    res.json({ success: true, data: { accounts: data } });
  } catch (error) { next(error); }
};
