import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserOrganization } from '../models/UserOrganization';
import { Role } from '../models/Role';
import { requestContext } from '../../../context';
import AuditLog from '../../books/models/AuditLog';
import { recordAccessChange } from '../services/accessAudit';
import { PlanLimitError, PlanQuotaService } from '../../../core/services/PlanQuotaService';

const MIN_PASSWORD_LENGTH = 8;
const employees = () => mongoose.connection.collection('employees');
const fail = (message: string, statusCode = 400) => Object.assign(new Error(message), { statusCode });

/** The signed-in company. It never comes from a header or the request body. */
function workspaceId() {
  const orgId = requestContext.getStore()?.orgId;
  if (!orgId || !mongoose.isValidObjectId(orgId)) throw fail('Authenticated workspace is required', 401);
  return orgId;
}

const companyScope = (orgId: string) => ({ $or: [
  { companyId: new mongoose.Types.ObjectId(orgId) }, { companyId: orgId },
  { orgId: new mongoose.Types.ObjectId(orgId) }, { orgId }
] });

const normalizeEmail = (value: unknown) => typeof value === 'string' ? value.trim().toLowerCase() : '';
const displayName = (employee: any) => `${employee.firstName || ''} ${employee.lastName || ''}`.trim() || employee.email;

/** Workspace owners and HRMS administrators administer all products; they do not hold a custom role. */
async function administratorCheck(orgId: string) {
  const company = await mongoose.connection.collection('companyprofiles').findOne(
    { _id: new mongoose.Types.ObjectId(orgId) }, { projection: { createdBy: 1, email: 1 } });
  return (employee: any) => employee.isWorkspaceOwner === true || ['admin', 'owner'].includes(String(employee.role || '').trim().toLowerCase()) ||
    Boolean(company && (String(company.createdBy || '') === String(employee._id) ||
      normalizeEmail(company.email) && normalizeEmail(company.email) === normalizeEmail(employee.email)));
}

async function workspaceRole(orgId: string, value: unknown) {
  const role = mongoose.isValidObjectId(value) ? await Role.findOne({ _id: String(value), orgId }) : null;
  if (!role) throw fail('Choose a role that exists in this workspace');
  return role;
}

async function companyEmployee(orgId: string, id: unknown) {
  const employee = typeof id === 'string' && mongoose.isValidObjectId(id)
    ? await employees().findOne({ _id: new mongoose.Types.ObjectId(id), ...companyScope(orgId) }) : null;
  if (!employee) throw fail('User not found in this workspace', 404);
  return employee;
}

async function assignRole(orgId: string, employee: any, role: any) {
  const email = normalizeEmail(employee.email);
  if (!email) throw fail('This employee has no email address in HRMS');
  const existing = await UserOrganization.findOne({ orgId, $or: [{ userId: employee._id }, { email }] });
  if (existing?.isAdmin) throw fail('A workspace administrator does not need a role', 409);
  const previousRoleId = existing?.roleId ? String(existing.roleId) : null;
  const mapping = existing || new UserOrganization({ orgId, email });
  mapping.set({ email, name: displayName(employee), userId: employee._id, roleId: role._id, status: 'Active' });
  await mapping.save();
  // HRMS shows this label next to the employee; access itself is decided by the mapping above.
  await employees().updateOne({ _id: employee._id, ...companyScope(orgId) }, { $set: { booksRole: role.name } });
  return { mapping, previousRoleId };
}

/** Creates a login for someone who is not in HRMS yet, with a workspace role. */
export const inviteUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = workspaceId();
    const email = normalizeEmail(req.body?.email);
    const { password } = req.body || {};
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().replace(/\s+/g, ' ') : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail('Enter a valid email address');
    if (!name || name.length > 120) throw fail('Enter a name of 1 to 120 characters');
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH || Buffer.byteLength(password) > 72) {
      throw fail(`Enter a password of at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    const role = await workspaceRole(orgId, req.body?.roleId);
    // An existing account keeps its password and details; it is only ever given a role.
    if (await employees().findOne({ email, ...companyScope(orgId) }, { projection: { _id: 1 } })) {
      throw fail('This person is already in your company. Use "Assign Existing Employee" to give them a role.', 409);
    }
    if (await employees().findOne({ email }, { projection: { _id: 1 } })) {
      throw fail('This email address cannot be used for a new login. Use a different email address.', 409);
    }
    // Both are checked first so that a full plan does not leave a login without a role.
    for (const resource of ['users', 'employees']) {
      const quota = await PlanQuotaService.assertWithinQuota(orgId, resource, 1);
      if (!quota.allowed) throw new PlanLimitError(quota);
    }
    const [firstName, ...rest] = name.split(' ');
    const employee = {
      employeeId: 'EMP-' + new mongoose.Types.ObjectId().toString().slice(-8).toUpperCase(),
      email, password: await bcrypt.hash(password, 10), firstName, lastName: rest.join(' '), role: 'Employee',
      companyId: new mongoose.Types.ObjectId(orgId), isWorkspaceOwner: false, isActive: true, employeeStatus: 'Active',
      booksRole: role.name, createdAt: new Date(), updatedAt: new Date()
    };
    const { insertedId } = await employees().insertOne(employee);
    let mapping;
    try {
      ({ mapping } = await assignRole(orgId, { ...employee, _id: insertedId }, role));
    } catch (error) {
      await employees().deleteOne({ _id: insertedId });
      throw error;
    }
    await recordAccessChange(req, 'User', 'Create', mapping._id, undefined, { email, name, roleId: String(role._id), roleName: role.name });
    res.status(201).json({ success: true, message: 'User created and role assigned', data: mapping });
  } catch (error) { next(error); }
};

export const assignEmployeeRole = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = workspaceId();
    const employee = await companyEmployee(orgId, req.params.id);
    if (employee.isActive === false) throw fail('This employee is inactive in HRMS', 409);
    if ((await administratorCheck(orgId))(employee)) throw fail('A workspace administrator does not need a role', 409);
    const role = await workspaceRole(orgId, req.body?.roleId);
    const { mapping, previousRoleId } = await assignRole(orgId, employee, role);
    await recordAccessChange(req, 'User', 'Update', mapping._id, { roleId: previousRoleId },
      { email: mapping.email, roleId: String(role._id), roleName: role.name });
    res.json({ success: true, message: 'Role assigned', data: mapping });
  } catch (error) { next(error); }
};

/** The company's HRMS people with the ERP role each of them holds. */
export const getOrganizationUsers = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = workspaceId();
    const [mappings, people, isAdministrator] = await Promise.all([
      UserOrganization.find({ orgId }).populate({ path: 'roleId', match: { orgId }, select: 'name' }).lean(),
      employees().find(companyScope(orgId), { projection: { firstName: 1, lastName: 1, email: 1, role: 1, isActive: 1, isWorkspaceOwner: 1 } }).toArray(),
      administratorCheck(orgId)
    ]);
    const byEmail = new Map(mappings.map(mapping => [normalizeEmail(mapping.email), mapping]));
    const row = (person: any, mapping: any, administrator: boolean) => ({
      _id: String(person._id), firstName: person.firstName || '', lastName: person.lastName || '', email: person.email,
      role: person.role || 'Employee', isWorkspaceOwner: administrator,
      booksRole: administrator ? 'Admin' : mapping?.status === 'Active' && mapping.roleId?.name || 'No Access',
      roleId: administrator ? null : mapping?.roleId || null,
      hasAccess: administrator || Boolean(mapping?.status === 'Active' && mapping.roleId),
      isActive: person.isActive !== false, status: person.isActive !== false ? 'Active' : 'Inactive'
    });
    const users = people.map(person => {
      const email = normalizeEmail(person.email), mapping = byEmail.get(email);
      byEmail.delete(email);
      return row(person, mapping, mapping?.isAdmin === true || isAdministrator(person));
    });
    for (const mapping of byEmail.values()) {
      const [firstName, ...rest] = String(mapping.name || mapping.email).split(' ');
      users.push(row({ _id: mapping._id, firstName, lastName: rest.join(' '), email: mapping.email, role: 'Member',
        isActive: mapping.status === 'Active' }, mapping, mapping.isAdmin === true));
    }
    res.json({ success: true, data: users });
  } catch (error) { next(error); }
};

/** Takes away ERP access only. The HRMS employee record is never deleted here. */
export const removeUserFromOrg = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = workspaceId();
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) throw fail('User not found in this workspace', 404);
    const mapping = await UserOrganization.findOne({ orgId, $or: [{ _id: id }, { userId: id }] });
    if (!mapping) throw fail('This user has no ERP access to remove', 404);
    if (mapping.isAdmin) throw fail('A workspace administrator cannot be removed here', 403);
    await UserOrganization.findOneAndDelete({ _id: mapping._id, orgId });
    await employees().updateOne({ email: normalizeEmail(mapping.email), ...companyScope(orgId) }, { $unset: { booksRole: '' } });
    await recordAccessChange(req, 'User', 'Delete', mapping._id, { email: mapping.email, roleId: String(mapping.roleId || '') });
    res.json({ success: true, message: 'ERP access removed. The employee stays in HRMS.' });
  } catch (error) { next(error); }
};

/** Who changed which user or role, newest first. */
export const getAccessHistory = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = workspaceId();
    const logs = await AuditLog.find({ orgId, module: { $in: ['Access:User', 'Access:Role'] } }).sort({ createdAt: -1 }).limit(200).lean();
    const ids = [...new Set(logs.map((log: any) => log.userId))].filter(id => mongoose.isValidObjectId(id)).map(id => new mongoose.Types.ObjectId(String(id)));
    const people = await employees().find({ _id: { $in: ids }, ...companyScope(orgId) }, { projection: { firstName: 1, lastName: 1, email: 1 } }).toArray();
    const names = new Map(people.map(person => [String(person._id), displayName(person)]));
    res.json({ success: true, data: logs.map((log: any) => ({
      _id: String(log._id), createdAt: log.createdAt, changedBy: names.get(String(log.userId)) || String(log.userId),
      type: log.module.slice('Access:'.length), action: log.action, oldValues: log.oldValues, newValues: log.newValues
    })) });
  } catch (error) { next(error); }
};

export const joinOrganization = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?._id;
    const { orgId } = req.body || {};
    if (!userId || typeof orgId !== 'string' || !orgId) throw fail('Missing userId or orgId');
    const mapping = await UserOrganization.findOneAndUpdate({ userId, orgId, status: 'Invited' }, { status: 'Active' }, { returnDocument: 'after' });
    if (!mapping) throw fail('Invite not found or already active', 404);
    res.json({ success: true, data: mapping });
  } catch (error) { next(error); }
};
