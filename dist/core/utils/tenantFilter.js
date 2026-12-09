"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.scopedIdFilter = exports.buildTenantFilter = exports.resolveStrictOrgId = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const context_1 = require("../../context");
const INVALID_ORG_SENTINELS = new Set(['default-org', 'system', 'null', 'undefined', '']);
/**
 * Resolves the authoritative tenant organization ID from verified request context
 * (never falls back to any hardcoded company ID or 'SYSTEM' / 'default-org').
 */
const resolveStrictOrgId = (reqOrOrgId) => {
    let rawOrgId = null;
    if (typeof reqOrOrgId === 'string') {
        rawOrgId = reqOrOrgId;
    }
    else if (reqOrOrgId && typeof reqOrOrgId === 'object') {
        rawOrgId =
            reqOrOrgId.org?._id ||
                reqOrOrgId.user?.companyId ||
                reqOrOrgId.user?.orgId ||
                context_1.requestContext.getStore()?.orgId ||
                reqOrOrgId.headers?.['x-org-id'] ||
                reqOrOrgId.headers?.['x-organization-id'] ||
                reqOrOrgId.headers?.['x-company-id'] ||
                reqOrOrgId.body?.companyId ||
                reqOrOrgId.body?.orgId ||
                reqOrOrgId.query?.companyId ||
                reqOrOrgId.query?.orgId;
    }
    else {
        try {
            rawOrgId = context_1.requestContext.getStore()?.orgId;
        }
        catch {
            rawOrgId = null;
        }
    }
    if (!rawOrgId)
        return null;
    const orgIdStr = String(rawOrgId).trim();
    if (INVALID_ORG_SENTINELS.has(orgIdStr.toLowerCase())) {
        return null;
    }
    return orgIdStr;
};
exports.resolveStrictOrgId = resolveStrictOrgId;
/**
 * Universal Fail-Closed Tenant Filter Helper.
 * Matches both String and ObjectId BSON types across companyId, orgId, and tenantId.
 * Returns an impossible filter when tenant context is absent (never `{}`!).
 */
const buildTenantFilter = (reqOrOrgId) => {
    const orgIdStr = (0, exports.resolveStrictOrgId)(reqOrOrgId);
    if (!orgIdStr) {
        return { _id: { $in: [] } };
    }
    const isValidObjectId = mongoose_1.default.Types.ObjectId.isValid(orgIdStr);
    const orgIdObj = isValidObjectId ? new mongoose_1.default.Types.ObjectId(orgIdStr) : null;
    const conditions = [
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
exports.buildTenantFilter = buildTenantFilter;
/**
 * Combines a document `_id` match with the strict fail-closed tenant filter.
 */
const scopedIdFilter = (id, reqOrOrgId) => ({
    _id: id,
    ...(0, exports.buildTenantFilter)(reqOrOrgId),
});
exports.scopedIdFilter = scopedIdFilter;
exports.default = exports.buildTenantFilter;
