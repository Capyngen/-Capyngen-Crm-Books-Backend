import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { verifyCapyngenToken, requireFeature } from '../core/middlewares/hrmsAuth';

const uri = process.env.ERP_TEST_MONGO_URI;
test('sessions identify one active scoped employee and never substitute another workspace member', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const previousSecret = process.env.ACCESS_TOKEN_SECRET;
  const secret = randomBytes(48).toString('hex'); process.env.ACCESS_TOKEN_SECRET = secret;
  await mongoose.connect(uri!, { dbName: 'erp_test_session_' + new mongoose.Types.ObjectId() });
  try {
    const company = new mongoose.Types.ObjectId(), other = new mongoose.Types.ObjectId(), employee = new mongoose.Types.ObjectId();
    await mongoose.connection.collection('employees').insertMany([
      { _id: employee, email: 'qa-identity@example.invalid', companyId: company, role: 'Accountant', status: 'Active' },
      { _id: new mongoose.Types.ObjectId(), email: 'qa-identity@example.invalid', companyId: other, role: 'Admin', status: 'Active' }
    ]);
    const invoke = async (claims: Record<string, unknown>) => {
      const req: any = { headers: { authorization: 'Bearer ' + jwt.sign(claims, secret, { expiresIn: '10m' }) } };
      const result = { status: 0, body: null as any, req };
      const res: any = { status(code: number) { result.status = code; return res; }, json(body: any) { result.body = body; return res; } };
      await verifyCapyngenToken(req, res, () => { result.status = 200; }); return result;
    };
    const valid = await invoke({ _id: String(employee), companyId: String(company), role: 'Admin', isWorkspaceOwner: true });
    assert.equal(valid.status, 200); assert.equal(valid.req.user.role, 'Accountant'); assert.equal(valid.req.user.isWorkspaceOwner, false);
    assert.equal(valid.req.org._id, String(company));
    await mongoose.connection.collection('companyprofiles').insertOne({ _id: company, email: 'qa-identity@example.invalid', createdBy: employee });
    assert.equal((await invoke({ _id: String(employee), companyId: String(company) })).req.user.isWorkspaceOwner, true);
    await mongoose.connection.collection('companyprofiles').updateOne({ _id: company }, { $set: { email: 'new-owner@example.invalid', createdBy: new mongoose.Types.ObjectId() } });
    assert.equal((await invoke({ _id: String(employee), companyId: String(company), isWorkspaceOwner: true })).req.user.isWorkspaceOwner, false);
    assert.equal((await invoke({ _id: String(new mongoose.Types.ObjectId()), companyId: String(company) })).status, 401);
    assert.equal((await invoke({ _id: String(employee), companyId: String(other) })).status, 401);
    assert.equal((await invoke({ _id: String(employee), companyId: String(company), orgId: String(other) })).status, 401);
    const legacy = await invoke({ _id: String(company), companyId: String(company), email: 'qa-identity@example.invalid' });
    assert.equal(legacy.status, 200); assert.equal(legacy.req.user._id, String(employee));
    assert.equal((await invoke({ _id: String(company), email: 'qa-identity@example.invalid' })).status, 401);
    await mongoose.connection.collection('employees').insertOne({ email: 'qa-identity@example.invalid', companyId: company, role: 'Admin' });
    assert.equal((await invoke({ _id: String(company), companyId: String(company), email: 'qa-identity@example.invalid' })).status, 401);
    await mongoose.connection.collection('employees').updateOne({ _id: employee }, { $set: { status: 'Terminated' } });
    assert.equal((await invoke({ _id: String(employee), companyId: String(company) })).status, 401);
  } finally {
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
    if (previousSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET; else process.env.ACCESS_TOKEN_SECRET = previousSecret;
  }
});

test('an administrator cannot use banking features absent from current platform entitlements', async () => {
  const previousMode = process.env.NODE_ENV; process.env.NODE_ENV = 'test';
  try {
    for (const feature of ['accounts-banking-accounts', 'accounts-banking-reconciliation', 'accounts-banking-rules']) {
      let code = 0;
      const res: any = { status(value: number) { code = value; return res; }, json() { return res; } };
      const req: any = { user: { role: 'Admin' }, tenant: { features: ['accounts-accountant-chart-of-accounts'], subscription: { locked: false } } };
      await requireFeature(feature)(req, res, () => { code = 200; });
      assert.equal(code, 403);
      req.tenant.features.push(feature);
      await requireFeature(feature)(req, res, () => { code = 200; });
      assert.equal(code, 200);
    }
  } finally { if (previousMode === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previousMode; }
});
