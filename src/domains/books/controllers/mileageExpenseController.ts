import { Request, Response, NextFunction } from 'express';
import MileageExpense from '../models/MileageExpense';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

export const createMileageExpense = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await MileageExpense.create({ ...req.body, orgId, companyId: orgId });
    res.status(201).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const getMileageExpenses = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const docs = await MileageExpense.find(buildTenantFilter(orgId))
      .populate('vendorId', 'displayName companyName')
      .populate('customerId', 'displayName')
      .sort({ date: -1, createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const getMileageExpenseById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await MileageExpense.findOne(scopedIdFilter(String(req.params.id), orgId))
      .populate('vendorId', 'displayName')
      .populate('customerId', 'displayName');
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Mileage Expense not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateMileageExpense = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await MileageExpense.findOneAndUpdate(
      scopedIdFilter(String(req.params.id), orgId),
      { ...req.body, orgId, companyId: orgId },
      { new: true, runValidators: true }
    );
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Mileage Expense not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteMileageExpense = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await MileageExpense.findOneAndDelete(scopedIdFilter(String(req.params.id), orgId));
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Mileage Expense not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};
