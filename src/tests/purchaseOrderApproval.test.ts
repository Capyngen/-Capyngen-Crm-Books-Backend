import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import PurchaseOrder from '../domains/inventory/models/PurchaseOrder';
import Item from '../domains/inventory/models/Item';
import OrganizationSettings from '../domains/books/models/OrganizationSettings';
import Vendor from '../domains/inventory/models/Vendor';
import { ApprovalRule } from '../core/models/ApprovalRule';
import { ApprovalRequest } from '../core/models/ApprovalRequest';
import { ApprovalWorkflowService } from '../core/services/ApprovalWorkflowService';
import { PurchaseOrderApprovalService } from '../domains/inventory/services/PurchaseOrderApprovalService';

const uri = process.env.ERP_TEST_MONGO_URI;
test('purchase orders use configured approval, scoped atomic decisions and durable blanket commitments', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_po_approval_' + orgId });
  try {
    await OrganizationSettings.create({ orgId, baseCurrency: 'INR' });
    const item = await Item.create({ orgId, name: 'QA purchased item', sku: 'QA-PO' });
    const roleId = String(new mongoose.Types.ObjectId());
    await ApprovalRule.create({ orgId, module: 'purchase_orders', thresholdAmount: 100,
      autoApproveBelowThreshold: true, approverRoles: [roleId], isActive: true });
    const approvedVendor = await Vendor.create({ orgId, displayName: 'QA approved supplier', status: 'Active', onboardingStatus: 'Approved' });
    const make = (amount: number, extra = {}) => PurchaseOrder.create({ orgId, vendorId: approvedVendor._id,
      poNumber: 'QA-' + new mongoose.Types.ObjectId(), orderDate: new Date(), subTotal: amount,
      totalAmount: amount, status: 'Draft', approvalStatus: 'Draft', lineItems: [{ itemId: item._id, account: 'Inventory Asset', quantity: 1, rate: amount, amount }], ...extra });
    const creator = { user: { id: 'qa-creator', role: 'Accountant' }, userId: 'qa-creator', userRole: undefined };
    const small = await make(50);
    assert.equal((await PurchaseOrderApprovalService.requestApproval(orgId, String(small._id), creator)).approvalStatus, 'Approved');
    const po = await make(1000);
    const id = String(po._id);
    const pending = await Promise.all([PurchaseOrderApprovalService.requestApproval(orgId, id, creator), PurchaseOrderApprovalService.requestApproval(orgId, id, creator)]);
    assert.equal(pending[0].status, 'Draft'); assert.equal(pending[1].approvalStatus, 'Pending');
    assert.equal(await ApprovalRequest.countDocuments({ orgId, entityId: id }), 1);
    await assert.rejects(PurchaseOrderApprovalService.requestApproval('other-company', id, creator), /not found/);
    const params = { orgId, module: 'purchase_orders', documentId: id,
      approverUser: { id: 'qa-approver', role: 'Manager' }, approverRole: { _id: roleId, name: 'Procurement' } };
    await assert.rejects(ApprovalWorkflowService.approveTransaction({ ...params, approverRole: { _id: new mongoose.Types.ObjectId() } }), /permission/);
    assert.equal((await PurchaseOrder.findById(id))?.status, 'Draft');
    await PurchaseOrder.updateOne({ _id: id }, { $set: { totalAmount: 1001 } });
    await assert.rejects(ApprovalWorkflowService.approveTransaction(params), /amount changed/);
    assert.equal((await ApprovalRequest.findOne({ entityId: id }))?.status, 'Pending');
    await PurchaseOrder.updateOne({ _id: id }, { $set: { totalAmount: 1000 } });
    const approved = await Promise.all([ApprovalWorkflowService.approveTransaction(params), ApprovalWorkflowService.approveTransaction(params)]);
    assert.equal(String(approved[0]._id), String(approved[1]._id));
    assert.equal((await PurchaseOrder.findById(id))?.status, 'Issued');
    const rejected = await make(2000);
    await PurchaseOrderApprovalService.requestApproval(orgId, String(rejected._id), creator);
    await ApprovalWorkflowService.rejectTransaction({ ...params, documentId: String(rejected._id), reason: 'Wrong commercial terms' });
    assert.equal((await PurchaseOrder.findById(rejected._id))?.approvalStatus, 'Rejected');
    const blanket = await make(1000, { poType: 'Blanket', status: 'Issued', approvalStatus: 'Approved',
      blanketDetails: { maxAmount: 1000, amountUtilized: 0, validUntil: new Date(Date.now() + 86400000) } });
    const release = { requestId: 'qa-release-1', amount: 600, note: 'Approved commitment' };
    const releases = await Promise.all([PurchaseOrderApprovalService.recordBlanketRelease(orgId, String(blanket._id), release, 'qa-approver'),
      PurchaseOrderApprovalService.recordBlanketRelease(orgId, String(blanket._id), release, 'qa-approver')]);
    assert.equal(releases[0].blanketDetails?.amountUtilized, 600);
    assert.equal(releases[1].releases?.length, 1);
    await assert.rejects(PurchaseOrderApprovalService.recordBlanketRelease(orgId, String(blanket._id), { ...release, amount: 601 }, 'qa-approver'), /different/);
    await assert.rejects(PurchaseOrderApprovalService.recordBlanketRelease(orgId, String(blanket._id), { ...release, requestId: 'qa-release-2', amount: 401 }, 'qa-approver'), /ceiling/);
    const final = await PurchaseOrderApprovalService.recordBlanketRelease(orgId, String(blanket._id), { ...release, requestId: 'qa-release-2', amount: 400 }, 'qa-approver');
    assert.equal(final.blanketDetails?.amountUtilized, 1000);
    assert.equal(final.status, 'Issued'); // A commitment is neither physical receipt nor a supplier bill.
  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
