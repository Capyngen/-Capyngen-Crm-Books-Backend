import type { Request } from 'express';
import mongoose from 'mongoose';
import { getWorkspaceActor } from './workspaceActor';

/**
 * Salary figures in Books reports follow the roles configured in Capyngen HRMS (employees.role and roleconfigs).
 * This module only reads them; HRMS stays the place where those roles are managed.
 */

const PAYROLL_READ_ROLES = ['Admin', 'HR Head', 'HR', 'Accounts Head', 'Accounts Manager', 'Accounts Executive'];
const BASE_ROLES = [...PAYROLL_READ_ROLES.slice(1), 'Manager', 'Project Manager', 'Employee'];
const PREDEFINED_ROLES = [...PAYROLL_READ_ROLES, 'Manager', 'Project Manager', 'Employee',
  'Sales Head', 'Sales Manager', 'Sales Executive', 'Demo Specialist'];

const compact = (value: unknown) => typeof value === 'string' ? value.toLowerCase().replace(/[_\s-]+/g, '') : '';
const ROLE_NAMES = new Map([...PREDEFINED_ROLES.map(name => [compact(name), name] as const), ['accountant', 'Accounts Executive'] as const]);

/** A custom HRMS role acts as the predefined role it is based on; without one it is an ordinary employee. */
export function effectiveHrmsRole(role: unknown, baseRole?: unknown): string {
  const predefined = ROLE_NAMES.get(compact(role));
  if (predefined) return predefined;
  const base = ROLE_NAMES.get(compact(baseRole));
  return base && BASE_ROLES.includes(base) ? base : 'Employee';
}

/** Both the kind of role and the permission the company configured for it must allow payroll. */
export const hrmsRoleSeesPayroll = (role: string, permissions: Record<string, unknown>) =>
  role === 'Admin' || PAYROLL_READ_ROLES.includes(role) && permissions.manage_payroll === true;

export async function canReadPayroll(req: Request): Promise<boolean> {
  const orgId = String((req as any).org?._id || '');
  const actor = await getWorkspaceActor(req, orgId);
  if (!actor) return false;
  if (actor.isAdmin) return true;
  const storedRole = (req as any).user?.hrmsRole;
  if (typeof storedRole !== 'string' || !storedRole.trim() || !mongoose.isValidObjectId(orgId)) return false;
  if (effectiveHrmsRole(storedRole) === 'Admin') return true;
  const config = await mongoose.connection.collection('roleconfigs').findOne(
    { companyId: new mongoose.Types.ObjectId(orgId), departmentScope: 'HRMS',
      roleName: { $in: [...new Set([storedRole.trim(), effectiveHrmsRole(storedRole)])] } },
    { collation: { locale: 'en', strength: 2 }, projection: { permissions: 1, baseRole: 1 } });
  return hrmsRoleSeesPayroll(effectiveHrmsRole(storedRole, config?.baseRole), config?.permissions || {});
}
