import type { Request, Response, NextFunction } from 'express';
import mongoose, { type ClientSession } from 'mongoose';
import { Role } from '../models/Role';
import { UserOrganization } from '../models/UserOrganization';
import { requestContext } from '../../../context';
import { currentPermissions } from '../../../core/access/olderRoles';
import { recordAccessChange } from '../services/accessAudit';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';

function roleError(message: string, statusCode = 400) {
  return Object.assign(new Error(message), { statusCode });
}

function workspaceId() {
  const orgId = requestContext.getStore()?.orgId;
  if (!orgId) throw roleError('Authenticated workspace is required', 401);
  return orgId;
}

function permissionObject(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

export function mergeRolePermissions(req: Request, submitted: unknown, previous?: unknown) {
  const old = permissionObject(previous);
  const incoming = permissionObject(submitted);
  const next: Record<string, any> = { ...incoming, apps: { ...permissionObject(incoming.apps) } };
  for (const product of ['books', 'billing', 'inventory']) {
    if (workspaceHasProduct(req, product)) continue;
    delete next[product];
    delete next.apps[product];
    if (old[product] !== undefined) next[product] = old[product];
    if (old.apps?.[product] !== undefined) next.apps[product] = old.apps[product];
  }
  delete next.accounts;
  delete next.apps.accounts;
  // Managing users and roles belongs to workspace administrators and cannot be put into a role.
  for (const scope of ['settings', 'books', 'billing', 'inventory']) {
    const settings = scope === 'settings' ? next.settings : next[scope]?.settings;
    if (!settings || typeof settings !== 'object') continue;
    const { users: _users, roles: _roles, full: _full, ...rest } = settings;
    if (scope === 'settings') next.settings = rest; else next[scope] = { ...next[scope], settings: rest };
  }
  return next;
}

function roleId(value: unknown) {
  if (!mongoose.isValidObjectId(value)) throw roleError('Role not found', 404);
  return String(value);
}

function validatePermissionTree(value: unknown, depth = 0) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || depth > 8) throw roleError('Permissions must contain nested objects and boolean actions');
  for (const [key, child] of Object.entries(value)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw roleError('Invalid permission key');
    if (typeof child === 'boolean') continue;
    validatePermissionTree(child, depth + 1);
  }
}

async function roleInput(req: Request, orgId: string, session?: ClientSession, editingId?: string) {
  const { name, description, parentRoleId, permissions } = req.body || {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
    throw roleError('Enter a role name of 1 to 120 characters');
  }
  if (description !== undefined && (typeof description !== 'string' || description.length > 500)) {
    throw roleError('Role description must be at most 500 characters');
  }
  if (permissions === undefined || permissionObject(permissions) !== permissions) {
    throw roleError('Enter valid role permissions');
  }
  validatePermissionTree(permissions);
  if (parentRoleId && !mongoose.isValidObjectId(parentRoleId)) throw roleError('Choose a valid parent role');
  const visited = new Set(editingId ? [editingId] : []);
  let ancestor = parentRoleId;
  while (ancestor) {
    const id = String(ancestor);
    if (visited.has(id)) throw roleError('A role cannot inherit from itself or one of its descendants');
    visited.add(id);
    const parent = await Role.findOne({ _id: id, orgId }).select('parentRoleId').session(session ?? null);
    if (!parent) throw roleError('The parent role is unavailable');
    ancestor = parent.parentRoleId;
  }
  return { name: name.trim(), description: description?.trim(), parentRoleId: parentRoleId || undefined, permissions };
}

function respondToRoleError(error: unknown, next: NextFunction) {
  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
    next(roleError('This role name already exists', 409));
    return;
  }
  next(error);
}

export const getRoles = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const roles = await Role.find({ orgId: workspaceId() }).sort({ name: 1 }).lean();
    res.json({ success: true, data: roles.map(role => ({ ...role, permissions: currentPermissions(role.permissions) })) });
  } catch (error) { next(error); }
};

export const createRole = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = workspaceId();
    const input = await roleInput(req, orgId);
    const doc = await Role.create({ ...input, orgId, permissions: mergeRolePermissions(req, input.permissions) });
    await recordAccessChange(req, 'Role', 'Create', doc._id, undefined, { name: doc.name, permissions: doc.permissions });
    res.status(201).json({ success: true, data: doc });
  } catch (error) { respondToRoleError(error, next); }
};

export const updateRole = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = workspaceId();
    const id = roleId(req.params.id);
    const doc = await mongoose.connection.transaction(async session => {
      const role = await Role.findOne({ _id: id, orgId }).session(session);
      if (!role) throw roleError('Role not found', 404);
      const input = await roleInput(req, orgId, session, id);
      const before = { name: role.name, permissions: role.permissions };
      role.set({ ...input, permissions: mergeRolePermissions(req, input.permissions, role.permissions) });
      await role.save({ session });
      await recordAccessChange(req, 'Role', 'Update', role._id, before, { name: role.name, permissions: role.permissions }, session);
      return role;
    });
    res.json({ success: true, data: doc });
  } catch (error) { respondToRoleError(error, next); }
};

export const deleteRole = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = workspaceId();
    const id = roleId(req.params.id);
    await mongoose.connection.transaction(async session => {
      if (await UserOrganization.exists({ orgId, roleId: id, status: { $in: ['Active', 'Invited'] } }).session(session)) {
        throw roleError('Reassign users before deleting this role', 409);
      }
      if (await Role.exists({ orgId, parentRoleId: id }).session(session)) {
        throw roleError('Reassign child roles before deleting this role', 409);
      }
      const removed = await Role.findOneAndDelete({ _id: id, orgId }).session(session);
      if (!removed) throw roleError('Role not found', 404);
      await recordAccessChange(req, 'Role', 'Delete', removed._id, { name: removed.name, permissions: removed.permissions }, undefined, session);
    });
    res.json({ success: true, message: 'Role deleted' });
  } catch (error) { next(error); }
};

export const getRoleById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await Role.findOne({ _id: roleId(req.params.id), orgId: workspaceId() }).lean();
    if (!doc) throw roleError('Role not found', 404);
    res.json({ success: true, data: doc });
  } catch (error) { next(error); }
};
