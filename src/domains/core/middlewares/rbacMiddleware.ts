import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { UserOrganization } from '../models/UserOrganization';
import { Role } from '../models/Role';
import { requestContext } from '../../../context';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';

// Helper to get all child user IDs in the hierarchy
async function getChildUserIds(orgId: string, roleId: string): Promise<string[]> {
  // 1. Find all descendant roles of this roleId
  const allRoles = await Role.find({ orgId }).lean();
  
  const childrenByParent = new Map<string, string[]>();
  for (const role of allRoles) {
    if (!role.parentRoleId) continue;
    const parent = String(role.parentRoleId);
    const children = childrenByParent.get(parent);
    if (children) children.push(String(role._id)); else childrenByParent.set(parent, [String(role._id)]);
  }
  const descendantRoleIds = new Set<string>();
  const visited = new Set([roleId]);
  const queue = [roleId];
  for (let head = 0; head < queue.length; head++) {
    for (const childId of childrenByParent.get(queue[head]) || []) {
      if (visited.has(childId)) throw Object.assign(new Error('Reconcile the cyclic workspace role hierarchy'), { statusCode: 409 });
      visited.add(childId); descendantRoleIds.add(childId); queue.push(childId);
    }
  }

  if (descendantRoleIds.size === 0) return [];

  // 2. Find all users assigned to these descendant roles
  const users = await UserOrganization.find({ 
    orgId, 
    roleId: { $in: Array.from(descendantRoleIds) },
    status: 'Active'
  }).lean();

  return users.map(u => u.userId?.toString()).filter(Boolean) as string[];
}

export const loadRbacContext = async (req: Request, res: Response, next: NextFunction) => {
  const userId = String((req as any).user?._id || (req as any).user?.id || '');
  const orgId = String((req as any).org?._id || '');
  if (!userId || !orgId) return res.status(401).json({ success: false, message: 'Verified workspace identity is required' });
  try {
    const actor = await getWorkspaceActor(req, orgId);
    if (!actor) return res.status(403).json({ success: false, message: 'Workspace membership is not active' });
    const childUserIds = !actor.isAdmin && actor.roleId ? await getChildUserIds(orgId, actor.roleId) : [];
    requestContext.run({ userId, orgId, roleId: actor.roleId, isAdmin: actor.isAdmin, permissions: actor.permissions, childUserIds }, next);
  } catch (error) { next(error); }
};
