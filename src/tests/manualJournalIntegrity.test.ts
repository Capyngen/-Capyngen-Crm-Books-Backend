import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { createJournal, getJournalById, getJournals, updateJournal, deleteJournal, reverseJournal } from '../domains/books/controllers/journalController';
import Journal from '../domains/books/models/Journal';
import LedgerEntry from '../domains/books/models/LedgerEntry';
import { ApprovalWorkflowService } from '../core/services/ApprovalWorkflowService';
import { ChartOfAccount } from '../domains/books/models/ChartOfAccount';

const uri = process.env.ERP_TEST_MONGO_URI;
test('manual journals publish and reverse atomically while preserving tenant and approval state', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_manual_journal_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    await Promise.all([Journal.init(), LedgerEntry.init()]);
    await ChartOfAccount.create([{ orgId, accountName: 'Cash', accountType: 'Cash', status: 'Active' },
      { orgId, accountName: 'Equity', accountType: 'Equity', status: 'Active' }]);
    const admin = { _id: String(new mongoose.Types.ObjectId()), role: 'Admin' };
    const invoke = async (handler: any, body = {}, id?: string, tenant = orgId, user = admin) => {
      const result = { code: 200, body: null as any };
      const response = { status(code: number) { result.code = code; return response; }, json(data: any) { result.body = data; return response; } };
      await handler({ org: tenant ? { _id: tenant } : undefined, user, headers: {}, body, params: { id } }, response);
      return result;
    };
    const input = { journalNumber: 'QA-JOURNAL', status: 'Draft', date: new Date(), notes: 'QA journal', reportingMethod: 'accrual',
      lineItems: [{ account: 'Cash', debits: 100, credits: 0 }, { account: 'Equity', debits: 0, credits: 100 }] };
    const created = await invoke(createJournal, input);
    assert.equal(created.code, 201);
    const id = String(created.body._id);
    assert.equal(await LedgerEntry.countDocuments({ orgId }), 0);
    assert.equal((await invoke(getJournals, {}, undefined, '')).code, 401);
    assert.equal((await invoke(getJournalById, {}, id, String(new mongoose.Types.ObjectId()))).code, 404);
    assert.equal((await invoke(updateJournal, { status: 'Published' }, id)).code, 200);
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: id }), 1);
    assert.equal((await invoke(updateJournal, { notes: 'Changed after posting' }, id)).code, 409);
    assert.equal((await invoke(deleteJournal, {}, id)).code, 409);
    const invalid = await invoke(reverseJournal, { reversalDate: 'invalid' }, id);
    assert.equal(invalid.code, 400);
    assert.equal((await Journal.findById(id))?.status, 'Published');
    const reverse = await Promise.all([invoke(reverseJournal, { reversalReason: 'QA correction' }, id), invoke(reverseJournal, { reversalReason: 'QA correction' }, id)]);
    assert.ok(reverse.every(entry => entry.code === 201));
    assert.equal(String(reverse[0].body._id), String(reverse[1].body._id));
    assert.equal(await Journal.countDocuments({ orgId, reversalOfId: id }), 1);
    assert.equal(await LedgerEntry.countDocuments({ orgId }), 2);
    await ApprovalWorkflowService.setModuleRule(orgId, 'manual_journals', { isActive: true });
    const pending = await invoke(createJournal, { ...input, journalNumber: 'QA-PENDING', status: 'Published' }, undefined, orgId,
      { _id: String(new mongoose.Types.ObjectId()), role: 'Staff' });
    const pendingId = String(pending.body._id);
    assert.equal(pending.body.approvalStatus, 'Pending');
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: pendingId }), 0);
    await ApprovalWorkflowService.approveTransaction({ orgId, module: 'manual_journals', documentId: pendingId, approverUser: admin, approverRole: null });
    assert.equal((await Journal.findById(pendingId))?.status, 'Published');
    assert.equal(await LedgerEntry.countDocuments({ orgId, transactionId: pendingId }), 1);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
