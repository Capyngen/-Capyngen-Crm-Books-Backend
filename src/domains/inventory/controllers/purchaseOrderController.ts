import { createBlanketCallOff, cancelBlanketCallOff } from '../services/BlanketCallOffService';
import { CurrencyService } from '../../books/services/currencyService';
import { createHash } from 'node:crypto';
import { calculatePurchaseOrderCommercials } from '../services/PurchaseOrderCommercials';
import mongoose from 'mongoose';
import { ApprovalRequest } from '../../../core/models/ApprovalRequest';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { assertDirectBillAllowed, createMatchedVendorBill, getPurchaseBillMatch } from '../../books/services/PurchaseBillMatchingService';
import { Request, Response, NextFunction } from 'express';
import PurchaseOrder from '../models/PurchaseOrder';
import Bill from '../models/Bill';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { receivePurchaseOrder } from '../services/PurchaseReceivingService';
import { lockPurchasingVendor } from '../services/VendorMasterService';

export const createPurchaseOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await purchaseOrderAccess(req, 'create');
    const { orgId, user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);

    const commercials = await calculatePurchaseOrderCommercials(orgId, req.body);
    const policyAmount = req.body.poType === 'Blanket' ? Number(req.body.blanketDetails?.maxAmount) : commercials.totalAmount;
    if (!Number.isFinite(policyAmount) || policyAmount < 0 || (req.body.poType === 'Blanket' && (policyAmount <= 0 || !Number.isFinite(+new Date(req.body.blanketDetails?.validUntil)) || new Date(req.body.blanketDetails.validUntil).toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10)))) throw Object.assign(new Error('Enter an actual positive blanket ceiling and valid expiry'), { statusCode: 400 });
    const requestedStatus = req.body.status || 'Issued';
    if (!['Draft', 'Issued'].includes(requestedStatus)) throw new Error('Create a draft or submit a purchase order for issue');
    let finalStatus = requestedStatus;
    let finalApprovalStatus = 'Approved';

    if (requestedStatus === 'Draft') {
      finalStatus = 'Draft';
      finalApprovalStatus = 'Draft';
    } else {
      const evalResult = await ApprovalWorkflowService.evaluateApprovalNeed(
        orgId,
        'purchase_orders',
        policyAmount,
        user,
        userRole
      );

      if (evalResult.requiresApproval) {
        finalStatus = 'Draft';
        finalApprovalStatus = 'Pending';
      } else {
        finalStatus = 'Issued';
        finalApprovalStatus = 'Approved';
      }
    }

    const id = new mongoose.Types.ObjectId();
    const poNumber = req.body.poNumber || req.body.purchaseOrderNumber || req.body.orderNumber || 'PO-' + String(id).slice(-12).toUpperCase();
    const vendorId = req.body.vendorId || req.body.vendor;
    const requestId = req.body.requestId;
    if (requestId !== undefined && (typeof requestId !== 'string' || !requestId.trim() || requestId.length > 200)) throw Object.assign(new Error('Enter a valid purchase request ID'), { statusCode: 400 });
    const fingerprint = createHash('sha256').update(JSON.stringify([String(vendorId), commercials, requestedStatus, poNumber && req.body.poNumber, req.body.poType, req.body.orderDate, req.body.deliveryDate, req.body.blanketDetails, req.body.deliveryDestination, req.body.customerId, req.body.referenceNumber, req.body.shipmentPreference, req.body.paymentTerms, req.body.notes, req.body.terms])).digest('hex');

    const metadata = Object.fromEntries(['deliveryDestination', 'customerId', 'referenceNumber', 'deliveryDate', 'shipmentPreference', 'paymentTerms', 'notes', 'terms', 'poType'].filter(key => req.body[key] !== undefined).map(key => [key, req.body[key]]));
    const doc = await mongoose.connection.transaction(async session => {
    if (requestId) {
      const prior = await PurchaseOrder.findOne({ orgId, requestId }).session(session);
      if (prior) {
        if (prior.requestFingerprint !== fingerprint) throw Object.assign(new Error('This request ID belongs to a different purchase order'), { statusCode: 409 });
        return prior;
      }
    }
    await lockPurchasingVendor(orgId, String(vendorId), session, requestedStatus !== 'Draft');
    const doc = await new PurchaseOrder({
      ...metadata, ...commercials, _id: id, requestId, requestFingerprint: fingerprint, commercialVersion: 1,
      vendorId,
      poNumber,
      orderDate: req.body.orderDate ? new Date(req.body.orderDate) : new Date(),
      source: req.baseUrl.includes('/inventory') ? 'inventory' : req.baseUrl.includes('/billing') ? 'billing' : 'books',
      status: finalStatus,
      approvalStatus: finalApprovalStatus,
      companyId: orgId,
      orgId,
      createdBy: userId,
      receiptRevision: 0, billRevision: 0, approvalRevision: 0, releases: [],
      blanketDetails: req.body.poType === 'Blanket' ? { maxAmount: req.body.blanketDetails?.maxAmount, validUntil: req.body.blanketDetails?.validUntil, amountUtilized: 0 } : undefined
    }).save({ session });

    if (finalApprovalStatus === 'Pending') {
      await ApprovalWorkflowService.submitForApproval({
        orgId,
        module: 'purchase_orders',
        documentId: doc._id.toString(),
        documentNumber: doc.poNumber,
        amount: policyAmount,
        customerOrVendorName: req.body.vendorName || 'Vendor',
        requestedBy: userId || 'system',
        requestedByName: user?.displayName || user?.name || user?.email,
        creatorRoleId: roleId
      }, session);
    }
    return doc;
    });

    res.status(201).json({ success: true, data: doc });
  } catch (error: any) {
    next(error);
  }
};

export const getPurchaseOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await purchaseOrderAccess(req, 'view');
    const tenantFilter = buildTenantFilter(req);
    const docs = await PurchaseOrder.find(tenantFilter)
      .populate('vendorId', 'displayName companyName vendorName')
      .populate('customerId', 'displayName')
      .sort({ createdAt: -1 });

    const enriched = docs.map((po: any) => {
      const obj = po.toObject ? po.toObject() : po;
      obj.totalAmount = obj.totalAmount || obj.total || 0;
      obj.poDate = obj.poDate || obj.date || obj.createdAt;
      const v = obj.vendorId || obj.vendor;
      if (v && typeof v === 'object') {
        obj.vendorName = v.displayName || v.vendorName || v.companyName || obj.vendorName;
      }
      return obj;
    });

    res.status(200).json({ success: true, count: enriched.length, data: enriched });
  } catch (error: any) {
    next(error);
  }
};

export const getPurchaseOrderById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await purchaseOrderAccess(req, 'view');
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const doc = await PurchaseOrder.findOne(filter)
      .populate('vendorId', 'displayName companyName billingAddress taxNumber gstin')
      .populate('customerId', 'displayName');
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Purchase Order not found' });
    }
    const approval = await ApprovalRequest.findOne({ orgId, module: 'purchase_orders', entityId: String(doc._id) }).lean();
    const context = await ApprovalWorkflowService.resolveUserContext(req);
    const product = /\/api\/v1\/(books|billing|inventory)\b/.exec(req.baseUrl)?.[1] || 'books';
    const can = (action: string) => Boolean(actor.isAdmin || actor.permissions[product]?.purchases?.purchase_orders?.[action]);
    const mayApprove = Boolean(approval && ApprovalWorkflowService.canUserApprove(approval as any,
      { ...context.user, isAdmin: actor.isAdmin }, context.userRole));
    res.status(200).json({ success: true, data: { ...doc.toObject(), approvalHistory: approval?.timeline || [],
      capabilities: { edit: can('edit'), delete: can('delete'), approve: can('approve') && mayApprove } } });
  } catch (error: any) {
    next(error);
  }
};

export const updatePurchaseOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await purchaseOrderAccess(req, 'edit');
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const existing = await PurchaseOrder.findOne(filter);
    if (!existing) return res.status(404).json({ success: false, message: 'Purchase order not found' });
    if (existing.status !== 'Draft' || existing.approvalStatus === 'Pending') return res.status(409).json({ success: false, message: 'Only a draft outside pending approval can be edited' });
    if (req.body.status && req.body.status !== 'Draft') return res.status(409).json({ success: false, message: 'Submit the draft through the approval action before issue' });
    const editableFields = [
      'vendorId', 'deliveryDestination', 'customerId', 'poNumber', 'referenceNumber', 'orderDate',
      'deliveryDate', 'shipmentPreference', 'paymentTerms', 'lineItems', 'subTotal', 'discount',
      'discountType', 'taxWithheldType', 'taxWithheldAmount', 'adjustment', 'totalAmount', 'notes',
      'terms', 'status', 'currency', 'poType', 'blanketDetails'
    ];
    const updates = Object.fromEntries(editableFields
      .filter(field => Object.hasOwn(req.body || {}, field))
      .map(field => [field, req.body[field]]));
    if (updates.status && !['Draft', 'Issued', 'Cancelled'].includes(updates.status)) {
      return res.status(400).json({ success: false, message: 'Receipt and billing statuses are set by their workflows' });
    }
    if (updates.blanketDetails) {
      const details = updates.blanketDetails as any;
      const expiry = new Date(details.validUntil);
      if (!Number.isFinite(Number(details.maxAmount)) || Number(details.maxAmount) <= 0 || !Number.isFinite(+expiry)) return res.status(400).json({ success: false, message: 'Enter a positive blanket ceiling and valid expiry' });
      updates.blanketDetails = { maxAmount: Number(details.maxAmount), validUntil: expiry, amountUtilized: existing.blanketDetails?.amountUtilized || 0 };
    }
    const commercials = await calculatePurchaseOrderCommercials(String(existing.orgId || existing.companyId), { ...existing.toObject(), ...updates });
    if ((existing as any).blanketParentId) {
      const previous = await calculatePurchaseOrderCommercials(String(existing.orgId || existing.companyId), existing.toObject());
      const signature = (value: any) => JSON.stringify([value.lineItems.map((line: any) => [String(line.itemId), line.quantity, line.rate, line.taxRate]), value.discount, value.discountType, value.adjustment, value.taxWithheldType, value.taxWithheldAmount, value.currency]);
      if (signature(previous) !== signature(commercials) || (updates.vendorId && String(updates.vendorId) !== String(existing.vendorId)) || (updates.poType && updates.poType !== 'Standard'))
        return res.status(409).json({ success: false, message: 'Call-off commercial terms belong to the blanket agreement; cancel the unexecuted call-off to revise its commitment' });
    }
    const doc = await PurchaseOrder.findOneAndUpdate(
      { ...filter, approvalRevision: (existing as any).approvalRevision || 0, status: 'Draft', approvalStatus: { $ne: 'Pending' }, receiptRevision: { $not: { $gt: 0 } } },
      { $set: { ...updates, ...commercials, commercialVersion: 1, approvalStatus: 'Draft' }, $inc: { approvalRevision: 1 } },
      { returnDocument: 'after', runValidators: true }
    );
    if (!doc) {
      if (await PurchaseOrder.exists(filter)) {
        return res.status(409).json({ success: false, message: 'A PO with a recorded GRN cannot be edited or cancelled directly' });
      }
      return res.status(404).json({ success: false, message: 'Purchase Order not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error: any) {
    next(error);
  }
};

export const deletePurchaseOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await purchaseOrderAccess(req, 'delete');
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const doc = await PurchaseOrder.findOneAndDelete({ ...filter, blanketParentId: { $exists: false }, status: 'Draft', approvalStatus: { $ne: 'Pending' }, receiptRevision: { $not: { $gt: 0 } }, billRevision: { $not: { $gt: 0 } } });
    if (!doc) {
      if (await PurchaseOrder.exists(filter)) {
        return res.status(409).json({ success: false, message: 'Only an unexecuted draft outside pending approval can be deleted' });
      }
      return res.status(404).json({ success: false, message: 'Purchase Order not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error: any) {
    next(error);
  }
};

import { PurchaseOrderApprovalService } from '../services/PurchaseOrderApprovalService';

async function purchaseOrderAccess(req: Request, action: string) {
  const orgId = resolveStrictOrgId(req);
  const actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  const product = /\/api\/v1\/(books|billing|inventory)\b/.exec(req.baseUrl)?.[1] || 'books';
  if (!orgId || !actor) throw Object.assign(new Error('Authenticated workspace is required'), { statusCode: 401 });
  if (!actor.isAdmin && !actor.permissions[product]?.purchases?.purchase_orders?.[action]) {
    throw Object.assign(new Error('Purchase order ' + action + ' permission is required'), { statusCode: 403 });
  }
  return { orgId, actor };
}

export const requestPOApproval = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await purchaseOrderAccess(req, 'edit');
    const context = await ApprovalWorkflowService.resolveUserContext(req);
    const po = await PurchaseOrderApprovalService.requestApproval(orgId, String(req.params.id), { ...context, userId: actor.id });
    res.json({ success: true, data: po });
  } catch (error) { next(error); }
};

export const approvePOManager = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await purchaseOrderAccess(req, 'approve');
    const { user, userRole } = await ApprovalWorkflowService.resolveUserContext(req);
    const params = { orgId, module: 'purchase_orders', documentId: String(req.params.id),
      approverUser: { ...user, id: actor.id, isAdmin: actor.isAdmin }, approverRole: userRole, comments: req.body.comments };
    if (req.body.level === 'Rejected') await ApprovalWorkflowService.rejectTransaction({ ...params, reason: String(req.body.reason || req.body.comments || '') });
    else await ApprovalWorkflowService.approveTransaction(params);
    res.json({ success: true, data: await PurchaseOrder.findOne({ orgId, _id: req.params.id }) });
  } catch (error) { next(error); }
};

export const recordBlanketPORelease = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await purchaseOrderAccess(req, 'approve');
    const po = await PurchaseOrderApprovalService.recordBlanketRelease(orgId, String(req.params.id), req.body, actor.id);
    res.json({ success: true, data: po });
  } catch (error) { next(error); }
};

export const getVendorBillMatch = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const data = await getPurchaseBillMatch(orgId, String(req.params.id), workspaceHasProduct(req, 'inventory'));
    res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const matchVendorBill = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const { user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);
    const submittedBy = user?.displayName || user?.name || user?.email;
    const bill = await createMatchedVendorBill(orgId, String(req.params.id), req.body, String(userId || 'system'),
      async ({ bill, vendorName, session }) => {
        const policy = await ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'bills', bill.totalAmount, user, userRole);
        if (!policy.requiresApproval) return false;
        await ApprovalWorkflowService.submitForApproval({
          orgId, module: 'bills', documentId: String(bill._id), documentNumber: bill.billNumber,
          amount: bill.totalAmount, customerOrVendorName: vendorName, requestedBy: userId || 'system',
          requestedByName: submittedBy, creatorRoleId: roleId
        }, session);
        return true;
      });
    if (bill.status === 'Pending Approval') {
      ApprovalWorkflowService.notifyApprovalSubmitted({
        orgId, module: 'bills', documentId: String(bill._id), documentNumber: bill.billNumber,
        amount: bill.totalAmount, requestedByName: submittedBy
      });
    }
    res.status(201).json({ success: true, data: bill });
  } catch (error) { next(error); }
};

export const convertToBill = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const { user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);
    const inventoryEnabled = workspaceHasProduct(req, 'inventory');
    const result = await mongoose.connection.transaction(async session => {
      const po = await assertDirectBillAllowed(orgId, String(req.params.id), inventoryEnabled, session);
      const existing = await Bill.findOne({
        $and: [buildTenantFilter(orgId), { purchaseOrderId: po._id, status: { $nin: ['Void'] }, approvalStatus: { $ne: 'Rejected' } }]
      }).session(session);
      if (existing) return { bill: existing, created: false };
      const rule = await ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'bills', po.totalAmount, user, userRole);
      const id = new mongoose.Types.ObjectId();
      const bill = await new Bill({
        _id: id, orgId, companyId: orgId, vendorId: po.vendorId, billNumber: 'BILL-' + id.toString().slice(-12).toUpperCase(),
        orderNumber: po.poNumber, purchaseOrderId: po._id, billDate: new Date(),
        dueDate: po.deliveryDate || new Date(Date.now() + 30 * 86_400_000),
        accountsPayable: 'Accounts Payable', currency: po.currency,
        lineItems: po.lineItems.map(item => ({
          itemId: item.itemId, account: item.account || 'Cost of Goods Sold',
          quantity: item.quantity, rate: item.rate, discount: 0, amount: item.amount
        })),
        subTotal: po.subTotal, taxTotal: po.get('taxAmount') || 0, discount: po.discount, discountType: po.discountType,
        taxWithheldType: po.taxWithheldType, taxWithheldAmount: po.taxWithheldAmount, adjustment: po.adjustment,
        totalAmount: po.totalAmount, balanceDue: po.totalAmount, createdBy: userId || 'system',
        status: rule.requiresApproval ? 'Pending Approval' : 'Open',
        approvalStatus: rule.requiresApproval ? 'Pending' : 'Approved'
      }).save({ session });
      if (rule.requiresApproval) {
        await ApprovalWorkflowService.submitForApproval({
          orgId, module: 'bills', documentId: String(bill._id), documentNumber: bill.billNumber,
          amount: po.totalAmount, requestedBy: userId || 'system',
          requestedByName: user?.displayName || user?.name || user?.email, creatorRoleId: roleId
        }, session);
      } else {
        await po.updateOne({ $set: { status: 'Billed' } }, { session });
      }
      return { bill, created: true };
    });
    const newBill = result.bill;
    if (!result.created || newBill.status === 'Pending Approval') {
      if (result.created) ApprovalWorkflowService.notifyApprovalSubmitted({
        orgId, module: 'bills', documentId: String(newBill._id), documentNumber: newBill.billNumber,
        amount: newBill.totalAmount, requestedByName: user?.displayName || user?.name || user?.email
      });
      return res.status(result.created ? 201 : 200).json({ success: true, data: newBill });
    }

    // Post Bill to General Ledger & Journal consistently
    try {
      const { PostingEngine } = await import('../../books/services/PostingEngine');
      await PostingEngine.handleEvent('BILL_APPROVED', {
        billId: newBill._id.toString(),
        companyId: String(orgId),
        vendorId: newBill.vendorId?.toString(),
        subTotal: newBill.subTotal || 0,
        taxTotal: newBill.taxTotal || 0,
        grandTotal: newBill.totalAmount || 0,
        billDate: newBill.billDate,
        billNumber: newBill.billNumber
      });
    } catch (glErr) {
      console.error('Failed to post converted PO Bill to GL:', glErr);
    }
    try {
      await import('../../../core/events/eventBus').then(m => m.eventBus.emitAsync(m.EVENTS.BILL_CREATED, { bill: newBill, companyId: String(orgId) }));
    } catch (evErr) {
      console.warn('PO Bill eventBus error:', evErr);
    }

    res.status(201).json({
      success: true,
      message: 'Purchase Order successfully converted to Bill',
      data: newBill
    });
  } catch (error) {
    next(error);
  }
};

export const convertToReceive = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });

    const user = (req as any).user;
    const purchaseReceive = await receivePurchaseOrder(orgId, {
      purchaseOrderId: String(req.params.id),
      requestId: req.body?.requestId,
      items: req.body?.items,
      stagingDock: req.body?.stagingDock
    }, String(user?._id || user?.email || 'system'));
    const po = await PurchaseOrder.findOne({ $and: [buildTenantFilter(orgId), { _id: req.params.id }] });
    res.status(200).json({
      success: true,
      message: 'Goods receipt recorded and awaiting inspection.',
      data: { po, purchaseReceive }
    });
  } catch (error) {
    next(error);
  }
};

export const previewPurchaseOrderCommercials = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId } = await purchaseOrderAccess(req, 'create'); res.json({ success: true, data: await calculatePurchaseOrderCommercials(orgId, req.body) }); }
  catch (error) { next(error); }
};

export const getPurchaseOrderCommercialOptions = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId } = await purchaseOrderAccess(req, 'view'); res.json({ success: true, data: { currency: await CurrencyService.getBaseCurrency(orgId) } }); }
  catch (error) { next(error); }
};
export const createPurchaseCallOff = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await purchaseOrderAccess(req, 'create'); await purchaseOrderAccess(req, 'approve');
    res.status(201).json({ success: true, data: await createBlanketCallOff(orgId, String(req.params.id), String(req.params.releaseId), actor.id, req.body) });
  } catch (error) { next(error); }
};
export const cancelPurchaseCallOff = async (req: Request, res: Response, next: NextFunction) => {
  try { const { orgId, actor } = await purchaseOrderAccess(req, 'delete');
    res.json({ success: true, data: await cancelBlanketCallOff(orgId, String(req.params.id), actor.id, req.body.reason) });
  } catch (error) { next(error); }
};
