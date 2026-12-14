import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PostingEngine } from '../domains/books/services/PostingEngine';

test('financial posting rejects missing organization and unknown events before account writes', async () => {
  await assert.rejects(PostingEngine.handleEvent('INVOICE_APPROVED', { total: 100 }), /organization is required/);
  await assert.rejects(PostingEngine.handleEvent('INVOICE_APPROVED', { companyId: 'SYSTEM' }), /organization is required/);
  await assert.rejects(PostingEngine.handleEvent('UNKNOWN_EVENT', { orgId: 'qa-workspace' }), /Unsupported financial event/);
});
