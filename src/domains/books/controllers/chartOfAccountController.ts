import { Request, Response } from 'express';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

export const getAccounts = async (req: Request, res: Response) => {
  try {
    const accounts = await ChartOfAccount.find(buildTenantFilter(req)).sort({ createdAt: -1 });
    res.json(accounts);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const getAccountById = async (req: Request, res: Response) => {
  try {
    const account = await ChartOfAccount.findOne(scopedIdFilter(String(req.params.id), req));
    if (!account) return res.status(404).json({ message: 'Not found' });
    res.json(account);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createAccount = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const account = new ChartOfAccount({
      ...req.body,
      orgId,
      companyId: orgId,
    });
    const saved = await account.save();
    res.status(201).json(saved);
  } catch (error: any) {
    res.status(400).json({ message: error.message || 'Bad Request' });
  }
};

export const updateAccount = async (req: Request, res: Response) => {
  try {
    const updated = await ChartOfAccount.findOneAndUpdate(
      scopedIdFilter(String(req.params.id), req),
      req.body,
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'Not found' });
    res.json(updated);
  } catch (error: any) {
    res.status(400).json({ message: error.message || 'Bad Request' });
  }
};

export const deleteAccount = async (req: Request, res: Response) => {
  try {
    const deleted = await ChartOfAccount.findOneAndDelete(scopedIdFilter(String(req.params.id), req));
    if (!deleted) return res.status(404).json({ message: 'Not found' });
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};
