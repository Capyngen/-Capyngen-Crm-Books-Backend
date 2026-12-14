import { calculatePurchaseOrderCommercials } from './PurchaseOrderCommercials';
import mongoose from 'mongoose';
import PurchaseOrder, { type IPurchaseOrder } from '../models/PurchaseOrder';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { lockPurchasingVendor } from './VendorMasterService';

export class PurchaseOrderApprovalService {
  static async recordBlanketRelease(orgId: string, poId: string, input: { requestId: string; amount: number; note: string }, actorId: string) {
    if (!/^[\w-]{1,100}$/.test(input.requestId || '') || !actorId) throw new Error('Provide an authenticated release request ID');
    const amount = Number(input.amount), cents = Math.round(amount * 100);
    if (!Number.isSafeInteger(cents) || cents <= 0 || Math.abs(amount * 100 - cents) > 0.000001) throw new Error('Enter a positive release amount with at most two decimal places');
    const note = typeof input.note === 'string' ? input.note.trim() : '';
    if (!note || note.length > 2000) throw new Error('Enter a release note of at most 2000 characters');
    return mongoose.connection.transaction(async session => {
      const po = await PurchaseOrder.findOneAndUpdate({ orgId, _id: poId }, { $inc: { approvalRevision: 1 } }, { session, returnDocument: 'after' });
      if (!po || po.poType !== 'Blanket' || !po.blanketDetails) throw new Error('Blanket purchase order not found in this workspace');
      const releases: NonNullable<IPurchaseOrder['releases']> = po.releases || [];
      const prior = releases.find(release => release.requestId === input.requestId);
      if (prior) {
        if (prior.amount !== amount || prior.note !== note) throw new Error('The release request ID belongs to different details');
        return po;
      }
      if (po.status !== 'Issued' || !['Approved', 'ManagerApproved', 'DirectorApproved'].includes(po.approvalStatus || '')) throw new Error('Only an approved issued blanket order can record a release');
      if (!po.blanketDetails.validUntil || !Number.isFinite(+new Date(po.blanketDetails.validUntil)) || new Date(po.blanketDetails.validUntil).toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10)) throw new Error('The blanket order expiry is missing or has passed');
      const ceiling = Math.round(Number(po.blanketDetails.maxAmount) * 100);
      const utilized = Math.round(Number(po.blanketDetails.amountUtilized || 0) * 100);
      const recorded = releases.filter((release: any) => !release.cancelledAt).reduce((sum, release) => sum + Math.round(release.amount * 100), 0);
      if (recorded !== utilized) throw new Error('Reconcile legacy blanket utilization before recording another release');
      if (!Number.isSafeInteger(ceiling) || ceiling <= 0 || utilized + cents > ceiling) throw new Error('The release exceeds the blanket order ceiling');
      po.blanketDetails.amountUtilized = (utilized + cents) / 100;
      po.releases = [...(po.releases || []), { requestId: input.requestId, amount, note, actorId, date: new Date() }];
      return po.save({ session });
    });
  }
  static async requestApproval(orgId: string, poId: string, context: {
    user: any; userId: string; userRole: any; roleId?: string;
  }) {
    if (!orgId || !context.userId) throw new Error('Authenticated workspace user is required');
    return mongoose.connection.transaction(async session => {
      const po = await PurchaseOrder.findOneAndUpdate({ _id: poId, orgId },
        { $inc: { approvalRevision: 1 } }, { session, returnDocument: 'after' });
      if (!po) throw new Error('Purchase order not found in this workspace');
      if (po.status === 'Draft' && po.approvalStatus === 'Pending') return po;
      if (po.status !== 'Draft' || (po as any).receiptRevision > 0 || (po as any).billRevision > 0) throw new Error('Only an unexecuted draft can be submitted for approval');
      if (!Number.isFinite(po.totalAmount) || po.totalAmount <= 0) throw new Error('Reconcile purchase order amounts before submission');
      const amounts = await calculatePurchaseOrderCommercials(orgId, po.toObject(), session);
      if (Math.round(amounts.totalAmount * 100) !== Math.round(po.totalAmount * 100)) throw new Error('Review and save server-calculated purchase totals before submission');
      await lockPurchasingVendor(orgId, String(po.vendorId), session, true);
      const policyAmount = po.poType === 'Blanket' ? Number(po.blanketDetails?.maxAmount) : po.totalAmount;
      if (!Number.isFinite(policyAmount) || policyAmount < 0) throw new Error('Reconcile the purchase approval amount');
      const policy = await ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'purchase_orders', policyAmount, context.user, context.userRole);
      po.approvalStatus = policy.requiresApproval ? 'Pending' : 'Approved';
      po.status = policy.requiresApproval ? 'Draft' : 'Issued';
      await po.save({ session });
      if (policy.requiresApproval) await ApprovalWorkflowService.submitForApproval({
        orgId, module: 'purchase_orders', documentId: String(po._id), documentNumber: po.poNumber,
        amount: policyAmount, requestedBy: context.userId,
        requestedByName: context.user?.displayName || context.user?.name || context.user?.email || context.userId,
        creatorRoleId: context.roleId
      }, session);
      return po;
    });
  }
}
