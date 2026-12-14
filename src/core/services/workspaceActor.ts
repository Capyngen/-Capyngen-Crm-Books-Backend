import type { Request } from 'express';
import mongoose from 'mongoose';
import { currentPermissions } from '../access/olderRoles';
import { UserOrganization } from '../../domains/core/models/UserOrganization';

type ResourcePermissions = Record<string, boolean>;
type WorkspacePermissions = Record<string, Record<string, Record<string, ResourcePermissions>>>;
function safeStoredPermissions(value: unknown, depth = 0): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || depth > 8) return {};
  const safe: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;
    if (typeof child === 'boolean') safe[key] = child;
    else if (child && typeof child === 'object' && !Array.isArray(child)) safe[key] = safeStoredPermissions(child, depth + 1);
  }
  return safe;
}

export interface WorkspaceActor {
  id: string; orgId: string; name: string; role: string; roleId?: string;
  isAdmin: boolean; permissions: WorkspacePermissions;
}

export async function getWorkspaceActor(req: Request, orgId: string): Promise<WorkspaceActor | null> {
  const user = (req as any).user;
  const id = String(user?._id || user?.id || '');
  if (!id || String((req as any).org?._id || '') !== orgId) return null;
  const actor = {
    id, orgId, name: user.displayName || user.name || user.email || id,
    role: String(user.role || 'Operator')
  };
  const cached = (req as any).workspaceActor;
  if (cached && cached.id === id && cached.orgId === orgId) return cached as typeof actor & {
    isAdmin: boolean; roleId?: string; permissions: WorkspacePermissions;
  };
  // Workspace owners and HRMS administrators administer every product the company has.
  if (user.isWorkspaceOwner === true || String(user.hrmsRole || '').trim().toLowerCase() === 'admin') return { ...actor, role: 'Admin', isAdmin: true, permissions: {} as WorkspacePermissions };
  const legacyAdmin = user.workspaceRoleResolved !== true && ['admin', 'owner'].includes(actor.role.toLowerCase());
  const conditions: Record<string, unknown>[] = [];
  if (mongoose.isValidObjectId(id)) conditions.push({ userId: new mongoose.Types.ObjectId(id) });
  if (user.email) conditions.push({ email: String(user.email).toLowerCase() });
  if (!conditions.length) return { ...actor, isAdmin: legacyAdmin, permissions: {} as WorkspacePermissions };
  const mapping = await UserOrganization.findOne({ orgId, $or: conditions })
    .populate({ path: 'roleId', match: { orgId } }).lean();
  if (mapping && mapping.status !== 'Active') return null;
  const role = mapping?.roleId as { _id?: unknown; permissions?: WorkspacePermissions; name?: string } | undefined;
  const isAdmin = mapping ? mapping.isAdmin === true : legacyAdmin;
  const assignedRole = role?.name || actor.role;
  const reserved = ['admin', 'owner', 'superadmin', 'super admin', 'super_admin', 'hradmin', 'hr_admin'];
  return { ...actor, role: isAdmin ? 'Admin' : reserved.includes(assignedRole.toLowerCase()) ? 'Workspace member' : assignedRole,
    roleId: role?._id ? String(role._id) : undefined, isAdmin, permissions: currentPermissions(safeStoredPermissions(role?.permissions)) as WorkspacePermissions };
}
