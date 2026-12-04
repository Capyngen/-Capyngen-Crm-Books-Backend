import { Request, Response, NextFunction } from 'express';
import Machine from '../models/Machine';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

function resolveOrgId(req: Request): string {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  return orgId;
}

export const getMachines = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    const docs = await Machine.find(buildTenantFilter(orgId)).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (error) { next(error); }
};

export const getMachineById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    const doc = await Machine.findOne(scopedIdFilter(String(req.params.id), orgId));
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.status(200).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const createMachine = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    if (orgId && req.body) req.body.orgId = orgId;
    const doc = await Machine.create(req.body);
    res.status(201).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const updateMachine = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    const filter: any = { _id: req.params.id };
    if (orgId) filter.$or = [{ orgId }, { companyId: orgId }];
    const doc = await Machine.findOneAndUpdate(filter, req.body, { new: true, runValidators: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.status(200).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const deleteMachine = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveOrgId(req);
    const filter: any = { _id: req.params.id };
    if (orgId) filter.$or = [{ orgId }, { companyId: orgId }];
    const doc = await Machine.findOneAndDelete(filter);
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.status(200).json({ success: true, data: {} });
  } catch (error) { next(error); }
};
