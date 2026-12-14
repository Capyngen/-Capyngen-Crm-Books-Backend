import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import PurchaseOrder from '../models/PurchaseOrder';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { calculatePurchaseOrderCommercials } from './PurchaseOrderCommercials';
import { lockPurchasingVendor } from './VendorMasterService';

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export async function createBlanketCallOff(orgId: string, parentId: string, releaseId: string, actorId: string, input: any) {
  if (!orgId || !actorId || typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200 || !Array.isArray(input.items) || !input.items.length || input.items.length > 200)
    throw fail('Verified actor, stable request ID and call-off quantities are required', 400);
  const fingerprint = createHash('sha256').update(JSON.stringify([input.items, input.deliveryDate || null, input.notes || ''])).digest('hex');
  return mongoose.connection.transaction(async session => {
    const parent = await PurchaseOrder.findOneAndUpdate(scopedIdFilter(parentId, orgId), { $inc: { approvalRevision: 1 } }, { session, returnDocument: 'after' });
    if (!parent || parent.poType !== 'Blanket') throw fail('Blanket order not found', 404);
    const release = parent.releases?.find((entry: any) => entry.requestId === releaseId) as any;
    if (!release || release.cancelledAt) throw fail('Select an active recorded blanket release');
    if (release.callOffOrderId) {
      const previous = await PurchaseOrder.findOne(scopedIdFilter(String(release.callOffOrderId), orgId)).session(session);
      if (!previous || previous.requestId !== input.requestId || previous.callOffFingerprint !== fingerprint) throw fail('This release already has a different call-off order');
      return previous;
    }
    if (parent.status !== 'Issued' || !['Approved', 'ManagerApproved', 'DirectorApproved'].includes(parent.approvalStatus || '') || !parent.blanketDetails?.validUntil || parent.blanketDetails.validUntil.toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10))
      throw fail('Issue and approve a valid blanket agreement before creating its call-off');
    await lockPurchasingVendor(orgId, String(parent.vendorId), session, true);
    const seen = new Set<string>();
    const lineItems = input.items.map((selection: any) => {
      const key = String(selection.purchaseOrderLineId || '');
      const line = parent.lineItems.find((entry: any) => String(entry._id) === key);
      if (!line || seen.has(key) || typeof selection.quantity !== 'number' || !Number.isFinite(selection.quantity) || selection.quantity <= 0) throw fail('Select each agreement line once with a positive quantity', 400);
      seen.add(key);
      return { itemId: line.itemId, itemDetails: line.itemDetails, account: line.account, quantity: selection.quantity, rate: line.rate, taxRate: (line as any).taxRate || 0 };
    });
    const selectedSubtotal = lineItems.reduce((sum: number, line: any) => sum + Math.round(line.quantity * line.rate * 100), 0) / 100;
    if (!parent.subTotal) throw fail('Reconcile the agreement line values before call-off');
    const ratio = selectedSubtotal / parent.subTotal;
    const rounded = (value: number) => Math.round(value * 100) / 100;
    const amounts = await calculatePurchaseOrderCommercials(orgId, { lineItems, currency: parent.currency,
      discountType: parent.discountType, discount: parent.discountType === 'percent' ? parent.discount : rounded(parent.discount * ratio),
      adjustment: rounded(parent.adjustment * ratio), taxWithheldType: parent.taxWithheldType, taxWithheldAmount: rounded(parent.taxWithheldAmount * ratio) }, session);
    if (Math.round(amounts.totalAmount * 100) !== Math.round(release.amount * 100)) throw fail('Call-off commercial total must equal its recorded release commitment (' + parent.currency + ' ' + release.amount.toFixed(2) + ')');
    const deliveryDate = input.deliveryDate ? new Date(input.deliveryDate) : parent.deliveryDate;
    if (deliveryDate && !Number.isFinite(+deliveryDate)) throw fail('Enter a valid delivery date', 400);
    const id = new mongoose.Types.ObjectId();
    const child = await new PurchaseOrder({ _id: id, orgId, companyId: orgId, requestId: input.requestId, callOffFingerprint: fingerprint,
      poNumber: 'PO-' + String(id).slice(-12).toUpperCase(), poType: 'Standard', status: 'Draft', approvalStatus: 'Draft',
      vendorId: parent.vendorId, deliveryDestination: parent.deliveryDestination, customerId: parent.customerId,
      orderDate: new Date(), deliveryDate, paymentTerms: parent.paymentTerms, shipmentPreference: parent.shipmentPreference,
      terms: parent.terms, notes: input.notes, createdBy: actorId, source: parent.source, ...amounts,
      blanketParentId: parent._id, parentReleaseRequestId: releaseId, commercialVersion: 1 }).save({ session });
    release.callOffOrderId = child._id; parent.markModified('releases'); await parent.save({ session });
    return child;
  });
}

export async function cancelBlanketCallOff(orgId: string, id: string, actorId: string, reason: string) {
  if (!orgId || !actorId || typeof reason !== 'string' || !reason.trim() || reason.length > 500) throw fail('Verified actor and a cancellation reason are required', 400);
  return mongoose.connection.transaction(async session => {
    const child = await PurchaseOrder.findOneAndUpdate(scopedIdFilter(id, orgId), { $inc: { approvalRevision: 1 } }, { session, returnDocument: 'after' });
    if (!child?.blanketParentId) throw fail('Linked call-off order not found', 404);
    if (child.status === 'Cancelled') return child;
    if (!['Draft', 'Issued'].includes(child.status) || child.approvalStatus === 'Pending' || child.receiptRevision > 0 || child.billRevision > 0) throw fail('Withdraw pending approval and reconcile receiving/billing before cancelling this call-off');
    const parent = await PurchaseOrder.findOneAndUpdate(scopedIdFilter(String(child.blanketParentId), orgId), { $inc: { approvalRevision: 1 } }, { session, returnDocument: 'after' });
    const release = parent?.releases?.find((entry: any) => String(entry.callOffOrderId) === id) as any;
    if (!parent || !release || release.cancelledAt || !parent.blanketDetails) throw fail('Reconcile the original blanket release linkage');
    const remaining = Math.round(parent.blanketDetails.amountUtilized * 100) - Math.round(release.amount * 100);
    if (remaining < 0) throw fail('Reconcile agreement utilization before cancellation');
    release.cancelledAt = new Date(); release.cancelledBy = actorId; release.cancellationReason = reason.trim();
    parent.blanketDetails.amountUtilized = remaining / 100; parent.markModified('releases'); await parent.save({ session });
    child.status = 'Cancelled'; return child.save({ session });
  });
}
