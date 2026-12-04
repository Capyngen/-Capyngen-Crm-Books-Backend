import { Request, Response, NextFunction } from 'express';
import Routing from '../models/Routing';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

function resolveOrgId(req: Request): string {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  return orgId;
}

export const getRoutings = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    const docs = await Routing.find(buildTenantFilter(orgId)).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (error) { next(error); }
};

export const getRoutingById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    const doc = await Routing.findOne(scopedIdFilter(String(req.params.id), orgId));
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.status(200).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const createRouting = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    if (orgId && req.body) req.body.orgId = orgId;
    const doc = await Routing.create(req.body);
    res.status(201).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const updateRouting = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    const filter: any = { _id: req.params.id };
    if (orgId) filter.$or = [{ orgId }, { companyId: orgId }];
    const doc = await Routing.findOneAndUpdate(filter, req.body, { new: true, runValidators: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.status(200).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const deleteRouting = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    const filter: any = { _id: req.params.id };
    if (orgId) filter.$or = [{ orgId }, { companyId: orgId }];
    const doc = await Routing.findOneAndDelete(filter);
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.status(200).json({ success: true, data: {} });
  } catch (error) { next(error); }
};
