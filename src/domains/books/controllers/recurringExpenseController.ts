import { Request, Response, NextFunction } from 'express';
import RecurringExpense from '../models/RecurringExpense';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

export const createRecurringExpense = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await RecurringExpense.create({ ...req.body, orgId, companyId: orgId });
    res.status(201).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const getRecurringExpenses = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const docs = await RecurringExpense.find(buildTenantFilter(orgId))
      .populate('vendorId', 'displayName companyName')
      .populate('customerId', 'displayName')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const getRecurringExpenseById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await RecurringExpense.findOne(scopedIdFilter(String(req.params.id), orgId))
      .populate('vendorId', 'displayName')
      .populate('customerId', 'displayName');
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Recurring Expense not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateRecurringExpense = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await RecurringExpense.findOneAndUpdate(
      scopedIdFilter(String(req.params.id), orgId),
      { ...req.body, orgId, companyId: orgId },
      { new: true, runValidators: true }
    );
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Recurring Expense not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteRecurringExpense = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await RecurringExpense.findOneAndDelete(scopedIdFilter(String(req.params.id), orgId));
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Recurring Expense not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};
