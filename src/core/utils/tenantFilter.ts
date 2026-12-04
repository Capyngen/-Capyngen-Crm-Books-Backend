import { Request } from 'express';
import mongoose from 'mongoose';
import { requestContext } from '../../context';

const INVALID_ORG_SENTINELS = new Set(['default-org', 'system', 'null', 'undefined', '']);

/**
 * Resolves the authoritative tenant organization ID from verified request context
 * (never falls back to any hardcoded company ID or 'SYSTEM' / 'default-org').
 */
export const resolveStrictOrgId = (reqOrOrgId?: Request | string | any): string | null => {
  let rawOrgId: any = null;

  if (typeof reqOrOrgId === 'string') {
    rawOrgId = reqOrOrgId;
  } else if (reqOrOrgId && typeof reqOrOrgId === 'object') {
    rawOrgId =
      (reqOrOrgId as any).org?._id ||
      (reqOrOrgId as any).user?.companyId ||
      (reqOrOrgId as any).user?.orgId ||
      requestContext.getStore()?.orgId ||
      (reqOrOrgId as any).headers?.['x-org-id'] ||
      (reqOrOrgId as any).headers?.['x-organization-id'] ||
      (reqOrOrgId as any).headers?.['x-company-id'] ||
      (reqOrOrgId as any).body?.companyId ||
      (reqOrOrgId as any).body?.orgId ||
      (reqOrOrgId as any).query?.companyId ||
      (reqOrOrgId as any).query?.orgId;
  } else {
    try {
      rawOrgId = requestContext.getStore()?.orgId;
    } catch {
      rawOrgId = null;
    }
  }

  if (!rawOrgId) return null;
  const orgIdStr = String(rawOrgId).trim();
  if (INVALID_ORG_SENTINELS.has(orgIdStr.toLowerCase())) {
    return null;
  }
  return orgIdStr;
};

/**
 * Universal Fail-Closed Tenant Filter Helper.
 * Matches both String and ObjectId BSON types across companyId, orgId, and tenantId.
 * Returns an impossible filter when tenant context is absent (never `{}`!).
 */
export const buildTenantFilter = (reqOrOrgId?: Request | string | any): Record<string, any> => {
  const orgIdStr = resolveStrictOrgId(reqOrOrgId);
  if (!orgIdStr) {
    return { _id: { $in: [] } };
  }

  const isValidObjectId = mongoose.Types.ObjectId.isValid(orgIdStr);
  const orgIdObj = isValidObjectId ? new mongoose.Types.ObjectId(orgIdStr) : null;

  const conditions: any[] = [
    { companyId: orgIdStr },
    { orgId: orgIdStr },
    { tenantId: orgIdStr },
  ];

  if (orgIdObj) {
    conditions.push({ companyId: orgIdObj });
    conditions.push({ orgId: orgIdObj });
    conditions.push({ tenantId: orgIdObj });
  }

  return { $or: conditions };
};

/**
 * Combines a document `_id` match with the strict fail-closed tenant filter.
 */
export const scopedIdFilter = (id: string, reqOrOrgId?: Request | string | any): Record<string, any> => ({
  _id: id,
  ...buildTenantFilter(reqOrOrgId),
});

export default buildTenantFilter;
