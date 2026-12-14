import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Request, Response } from 'express';
import { getActiveWorkspaceProducts, requireProduct } from '../core/middlewares/entitlements';
import { requirePermission } from '../domains/core/middlewares/permissionMiddleware';
import { mergeRolePermissions } from '../domains/core/controllers/roleController';
import { requestContext } from '../context';

function request(products: string[], locked = false) {
  return { tenant: { entitled: true, products, subscription: { locked } } } as unknown as Request;
}

function statusFor(req: Request, middleware: (req: Request, res: Response, next: () => void) => unknown) {
  let status = 0;
  const res = {
    status(code: number) { status = code; return this; },
    json() { return this; },
  } as unknown as Response;
  middleware(req, res, () => { status = 200; });
  return status;
}

test('product access follows any active set and resumes after reactivation on the same workspace', () => {
  const products = ['accounts', 'billing', 'inventory'];
  for (let mask = 0; mask < 8; mask++) {
    const active = products.filter((_, index) => mask & (1 << index));
    for (const product of products) {
      assert.equal(statusFor(request(active), requireProduct(product)), active.includes(product) ? 200 : 403);
    }
  }
  assert.deepEqual(getActiveWorkspaceProducts(['Books', 'accounts', 'bad-value', null]), ['accounts']);
  assert.equal(statusFor(request(['unrecognized']), requireProduct('accounts')), 403);
  assert.equal(statusFor(request(['accounts', 'billing', 'inventory'], true), requireProduct('billing')), 403);
  assert.equal(statusFor(request(['billing', 'inventory']), requireProduct('accounts')), 403);
  assert.equal(statusFor(request(['billing', 'inventory', 'books']), requireProduct('accounts')), 200);
});

test('removing a product preserves its role configuration and prevents use of its privileges', () => {
  const original = { apps: { inventory: true, books: true }, inventory: { settings: { documents: { delete: true } } } };
  const revised = mergeRolePermissions(request(['accounts']), {
    apps: { books: true }, books: { settings: { documents: { view: true } } }
  }, original);
  assert.deepEqual(revised.inventory, original.inventory);
  assert.equal(revised.apps.inventory, true);

  requestContext.run({ orgId: 'qa', userId: 'qa-user', permissions: revised }, () => {
    assert.equal(statusFor(request(['accounts']), requirePermission('settings', 'documents', 'view')), 200);
    assert.equal(statusFor(request(['accounts']), requirePermission('settings', 'documents', 'create')), 403);
    assert.equal(statusFor(request(['accounts']), requirePermission('settings', 'documents', 'edit')), 403);
    assert.equal(statusFor(request(['accounts']), requirePermission('settings', 'documents', 'delete')), 403);
    assert.equal(statusFor(request(['accounts', 'inventory']), requirePermission('settings', 'documents', 'delete')), 200);
  });
});
