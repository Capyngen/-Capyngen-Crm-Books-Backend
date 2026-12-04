import { Request, Response } from 'express';
import Plan from '../models/Plan';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

export const getPlans = async (req: Request, res: Response) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const plans = await Plan.find(tenantFilter).sort({ createdAt: -1 }).lean();

    res.status(200).json({ success: true, count: plans.length, data: plans });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getPlanById = async (req: Request, res: Response) => {
  try {
    const plan = await Plan.findOne(scopedIdFilter(String(req.params.id), req)).lean();
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });
    res.status(200).json({ success: true, data: plan });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createPlan = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const payload = {
      ...req.body,
      orgId,
      companyId: orgId,
    };

    const plan = new Plan(payload);
    await plan.save();
    res.status(201).json({ success: true, data: plan });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updatePlan = async (req: Request, res: Response) => {
  try {
    const plan = await Plan.findOneAndUpdate(
      scopedIdFilter(String(req.params.id), req),
      req.body,
      { new: true, runValidators: true }
    );
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });
    res.status(200).json({ success: true, data: plan });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deletePlan = async (req: Request, res: Response) => {
  try {
    const plan = await Plan.findOneAndDelete(scopedIdFilter(String(req.params.id), req));
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });
    res.status(200).json({ success: true, data: {} });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
