import { Request, Response } from 'express';
import AuditLog from '../models/AuditLog';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';

const getOrgId = (req: any): string => {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  return orgId;
};

export const getAuditLogs = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const { module, action, userId, startDate, endDate, limit = 100, page = 1 } = req.query;

    const filter: any = { orgId };
    // User and role changes are listed for administrators under /rbac/history.
    filter.module = module && !String(module).startsWith('Access:') ? String(module) : { $not: /^Access:/ };
    if (action) filter.action = String(action);
    if (userId) filter.userId = String(userId);

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(String(startDate));
      if (endDate) filter.createdAt.$lte = new Date(String(endDate));
    }

    const skip = (Number(page) - 1) * Number(limit);
    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await AuditLog.countDocuments(filter);

    res.json({
      success: true,
      total,
      page: Number(page),
      limit: Number(limit),
      logs
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message || 'Error fetching audit logs' });
  }
};
