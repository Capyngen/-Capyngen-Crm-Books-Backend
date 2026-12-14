import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { verifyCapyngenToken } from '../core/middlewares/hrmsAuth';
import { loadRbacContext } from '../domains/core/middlewares/rbacMiddleware';
import { requirePermission } from '../domains/core/middlewares/permissionMiddleware';
import { createRole } from '../domains/core/controllers/roleController';
import { UserOrganization } from '../domains/core/models/UserOrganization';
import { Role } from '../domains/core/models/Role';
import { ApprovalWorkflowService } from '../core/services/ApprovalWorkflowService';
import { requestContext } from '../context';
import { resolveStrictOrgId, buildTenantFilter } from '../core/utils/tenantFilter';

test('unverified tenant IDs in headers, body and query do not establish tenant authority', () => {
  const req = { headers: { 'x-org-id': 'target-company' }, body: { companyId: 'target-company' }, query: { orgId: 'target-company' } };
  assert.equal(resolveStrictOrgId(req), null);
  assert.deepEqual(buildTenantFilter(req), { _id: { $in: [] } });
  assert.equal(resolveStrictOrgId({ ...req, org: { _id: 'verified-company' } }), 'verified-company');
});

const uri = process.env.ERP_TEST_MONGO_URI;
test('workspace RBAC ignores spoofed identity headers, current membership overrides global labels, and invalid hierarchies fail closed', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId()), otherOrg = String(new mongoose.Types.ObjectId());
  const oldSecret = process.env.ACCESS_TOKEN_SECRET, secret = randomBytes(48).toString('hex'); process.env.ACCESS_TOKEN_SECRET = secret;
  await mongoose.connect(uri!, { dbName: 'erp_test_rbac_identity_' + orgId });
  const app = express(); app.use(express.json(), verifyCapyngenToken, loadRbacContext);
  app.get('/context', (req: any, res) => res.json({ ...requestContext.getStore(), userRole: req.user.role,
    mayApprove: ApprovalWorkflowService.canUserApprove({ status: 'Pending', approverRoles: [] } as any, req.user, { name: 'Admin' }) }));
  app.get('/admin', requirePermission('settings', 'users', 'delete'), (_req, res) => res.json({ success: true }));
  app.post('/roles', requirePermission('settings', 'roles', 'create'), createRole);
  app.use((failure: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => res.status(failure.statusCode || 500).json({ message: failure.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.listening ? resolve() : server.once('listening', resolve));
  const address = server.address(); assert.ok(address && typeof address !== 'string');
  try {
    const user = new mongoose.Types.ObjectId(), otherAdmin = new mongoose.Types.ObjectId();
    await mongoose.connection.collection('employees').insertMany([
      { _id: user, companyId: new mongoose.Types.ObjectId(orgId), email: 'qa-rbac@example.invalid', role: 'Employee' },
      { _id: otherAdmin, companyId: new mongoose.Types.ObjectId(otherOrg), email: 'qa-rbac-admin@example.invalid', role: 'Admin' }
    ]);
    const role = await Role.create({ orgId, name: 'Admin', permissions: { books: { purchases: { vendors: { view: true, delete: 'false' } } } } });
    const membership = await UserOrganization.create({ orgId, userId: user, email: 'qa-rbac@example.invalid', roleId: role._id, isAdmin: false, status: 'Active' });
    const token = jwt.sign({ _id: String(user), companyId: orgId, role: 'Owner', isWorkspaceOwner: true }, secret);
    const adminToken = jwt.sign({ _id: String(otherAdmin), companyId: otherOrg }, secret);
    const call = async (path: string, auth = token, method = 'GET', body?: unknown) => {
      const response = await fetch('http://127.0.0.1:' + address.port + path, { method, headers: {
        Authorization: 'Bearer ' + auth, 'Content-Type': 'application/json', 'x-user-id': String(otherAdmin), 'x-org-id': otherOrg
      }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      return { status: response.status, body: await response.json() as any };
    };
    const actual = await call('/context');
    assert.equal(actual.status, 200); assert.equal(actual.body.userId, String(user)); assert.equal(actual.body.orgId, orgId);
    assert.equal(actual.body.isAdmin, false); assert.equal(actual.body.userRole, 'Workspace member'); assert.equal(actual.body.mayApprove, false);
    assert.equal(actual.body.permissions.books.purchases.vendors.view, true);
    assert.equal(actual.body.permissions.books.purchases.vendors.delete, undefined);
    assert.equal((await call('/admin')).status, 403);
    const invalidRole = await call('/roles', adminToken, 'POST', { name: 'QA invalid permissions', permissions: { books: { purchases: { vendors: { view: 'false' } } } } });
    assert.equal(invalidRole.status, 400); assert.equal(await Role.countDocuments({ orgId: otherOrg }), 0);
    await UserOrganization.updateOne({ _id: membership._id }, { $set: { status: 'Inactive' } });
    assert.equal((await call('/context')).status, 403);
    await UserOrganization.updateOne({ _id: membership._id }, { $set: { status: 'Active' } });
    const foreignRole = await Role.create({ orgId: otherOrg, name: 'QA foreign role', permissions: { books: { settings: { users: { delete: true } } } } });
    await UserOrganization.updateOne({ _id: membership._id }, { $set: { roleId: foreignRole._id } });
    const foreign = await call('/context'); assert.equal(foreign.status, 200); assert.deepEqual(foreign.body.permissions, {}); assert.equal(foreign.body.isAdmin, false);
    await UserOrganization.updateOne({ _id: membership._id }, { $set: { roleId: role._id } });
    const child = await Role.create({ orgId, name: 'QA descendant', parentRoleId: role._id, permissions: {} });
    await Role.updateOne({ _id: role._id }, { $set: { parentRoleId: child._id } });
    assert.equal((await call('/context')).status, 409);
    let code = 0, forwarded = false;
    const response: any = { status(value: number) { code = value; return response; }, json() { return response; } };
    await loadRbacContext({ headers: { 'x-user-id': String(otherAdmin), 'x-org-id': otherOrg } } as any, response, () => { forwarded = true; });
    assert.equal(code, 401); assert.equal(forwarded, false);
  } finally {
    server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
    if (oldSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET; else process.env.ACCESS_TOKEN_SECRET = oldSecret;
  }
});
