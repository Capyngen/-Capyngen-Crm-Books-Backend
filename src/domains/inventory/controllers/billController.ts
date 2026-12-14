import { requestContext } from '../../../context';
import { lockAccountingState } from '../../books/services/accountingState';
import LedgerEntry from '../../books/models/LedgerEntry';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { PostingEngine } from '../../books/services/PostingEngine';
import { validateTransactionLock } from '../../books/services/transactionLockService';
import mongoose from 'mongoose';
import { Request, Response, NextFunction } from 'express';
import Bill from '../models/Bill';
import { getPurchaseReversalActor } from '../../books/services/purchaseReversalAccess';
import { reverseMatchedVendorBill } from '../../books/services/MatchedBillReversalService';
import { matchedBillReversalBlocker } from '../../books/services/MatchedBillSettlement';
import PurchaseOrder from '../models/PurchaseOrder';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { assertDirectBillAllowed } from '../../books/services/PurchaseBillMatchingService';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { UserOrganization } from '../../core/models/UserOrganization';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

function hasManagedMatchFields(body: Record<string, any>) {
  const fields = ['matchedReceiptBill', 'vendorInvoiceNumber', 'vendorInvoiceKey', 'reversal', 'settlementRevision'];
  const lineFields = ['purchaseReceiptId', 'receiptLineId', 'purchaseOrderLineId', 'matchedAmountMinor', 'grnNumber', 'poQuantity', 'grnQuantity'];
  return Object.keys(body).some(field => fields.includes(field) || field.startsWith('$') || field.includes('.')) ||
    [body.items, body.lineItems].some(lines => Array.isArray(lines) &&
      lines.some(line => line && lineFields.some(field => Object.hasOwn(line, field))));
}

async function verifyBillPurchaseOrder(req: Request, orgId: string, orderId?: string, orderNumber?: string, vendorId?: string) {
  const order = !orderId && typeof orderNumber === 'string' && orderNumber
    ? await PurchaseOrder.findOne({ $and: [buildTenantFilter(orgId), { poNumber: orderNumber }] }).select('_id').lean()
    : undefined;
  const id = orderId || order?._id;
  if (!id) return;
  const po = await assertDirectBillAllowed(orgId, String(id), workspaceHasProduct(req, 'inventory'));
  if (vendorId && String(po.vendorId) !== String(vendorId)) throw new Error('The bill vendor must match the PO vendor');
}

export const createBill = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const user = (req as any).user;
    const userId = user?._id?.toString() || user?.id || requestContext.getStore()?.userId;

    let userRole = null;
    let roleId = requestContext.getStore()?.roleId;
    if (orgId && (userId || user?.email)) {
      const conditions: any[] = [];
      if (userId) {
        if (mongoose.isValidObjectId(userId)) conditions.push({ userId: new mongoose.Types.ObjectId(userId) });
        conditions.push({ userId: userId.toString() });
      }
      if (user?.email) {
        conditions.push({ email: user.email.toLowerCase() });
      }
      const userOrg = await UserOrganization.findOne({ orgId, $or: conditions }).populate('roleId').lean();
      if (userOrg?.roleId) {
        userRole = userOrg.roleId;
        roleId = (userOrg.roleId as any)._id?.toString();
      }
    }

    if (hasManagedMatchFields(req.body || {})) {
      return res.status(400).json({ success: false, message: 'Receipt matching fields are set by the matching workflow' });
    }
    await verifyBillPurchaseOrder(req, orgId, req.body.purchaseOrderId, req.body.orderNumber, req.body.vendorId || req.body.vendor);

    const requestedStatus = req.body.status || 'Open';
    let finalStatus = requestedStatus;
    let finalApprovalStatus = 'Approved';
    const billAmount = Number(req.body.totalAmount || req.body.total || 0);

    if (requestedStatus === 'Draft') {
      finalStatus = 'Draft';
      finalApprovalStatus = 'Draft';
    } else {
      const evalResult = await ApprovalWorkflowService.evaluateApprovalNeed(
        orgId,
        'bills',
        billAmount,
        user,
        userRole
      );

      if (evalResult.requiresApproval) {
        finalStatus = 'Pending Approval';
        finalApprovalStatus = 'Pending';
      }
    }

    const subTotal = Number(req.body.subTotal ?? req.body.subtotal ?? req.body.totalAmount ?? req.body.total ?? 0);
    const totalAmount = Number(req.body.totalAmount ?? req.body.total ?? subTotal);
    const billNumber = req.body.billNumber || `BILL-${Date.now()}`;
    const vendorId = req.body.vendorId || req.body.vendor;
    const lineItems = req.body.lineItems || (req.body.items || []).map((it: any) => ({
      itemId: it.item || it.itemId,
      account: it.account || 'Cost of Goods Sold',
      quantity: Number(it.quantity || 1),
      rate: Number(it.rate || 0),
      discount: Number(it.discount || 0),
      amount: Number(it.amount || ((it.quantity || 1) * (it.rate || 0)))
    }));

    const doc = await Bill.create({
      ...req.body,
      vendorId,
      billNumber,
      subTotal,
      totalAmount,
      balanceDue: req.body.balanceDue ?? totalAmount,
      accountsPayable: req.body.accountsPayable || 'Accounts Payable',
      currency: req.body.currency || 'INR',
      lineItems,
      status: finalStatus,
      approvalStatus: finalApprovalStatus,
      companyId: orgId,
      orgId,
      createdBy: userId
    });

    if (finalApprovalStatus === 'Pending') {
      await ApprovalWorkflowService.submitForApproval({
        orgId,
        module: 'bills',
        documentId: doc._id.toString(),
        documentNumber: doc.billNumber,
        amount: billAmount,
        customerOrVendorName: req.body.vendorName,
        requestedBy: userId || 'system',
        requestedByName: user?.displayName || user?.name || user?.email,
        creatorRoleId: roleId
      });
    } else if (doc.status !== 'Draft') {
      if (doc.lineItems && doc.lineItems.length > 0) {
        await doc.populate('lineItems.itemId').catch(() => {});
      }
      try {
        await import('../../../core/events/eventBus').then(m => m.eventBus.emitAsync(m.EVENTS.BILL_CREATED, { bill: doc, companyId: doc.companyId }));
      } catch (eventErr) {
        console.warn('Bill eventBus error:', eventErr);
      }

      const payload = {
        billId: doc._id.toString(),
        companyId: orgId,
        vendorId: doc.vendorId?.toString(),
        subTotal: doc.subTotal || 0,
        taxTotal: doc.taxTotal || 0,
        grandTotal: doc.totalAmount || doc.total || 0,
        billDate: doc.billDate,
        billNumber: doc.billNumber
      };
      try {
        await PostingEngine.handleEvent('BILL_APPROVED', payload);
      } catch (postErr) {
        console.error('Failed to post bill to GL:', postErr);
      }
    }

    res.status(201).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const getBills = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { ...tenantFilter };
    if (req.query.status) {
      filter.status = req.query.status;
    }
    const docs = await Bill.find(filter)
      .populate('vendorId', 'displayName companyName vendorName')
      .sort({ createdAt: -1 });

    const enriched = docs.map((b: any) => {
      const obj = b.toObject ? b.toObject() : b;
      obj.totalAmount = obj.totalAmount || obj.total || 0;
      obj.billDate = obj.billDate || obj.date || obj.createdAt;
      const v = obj.vendorId || obj.vendor;
      if (v && typeof v === 'object') {
        obj.vendorName = v.displayName || v.vendorName || v.companyName || obj.vendorName;
      }
      return obj;
    });

    res.status(200).json({ success: true, count: enriched.length, data: enriched });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const reverseBill = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const actor = await getPurchaseReversalActor(req, orgId, 'bills');
    if (!actor) return res.status(403).json({ success: false, message: 'Bill reversal permission is required' });
    const bill = await reverseMatchedVendorBill(orgId, String(req.params.id), req.body?.reason, actor);
    res.json({ success: true, data: bill });
  } catch (error) { next(error); }
};

export const getBillById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Invalid bill ID' });
    }
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const doc = await Bill.findOne(filter)
      .populate('vendorId', 'displayName')
      .populate('lineItems.itemId', 'name')
      .populate('lineItems.customerId', 'displayName');
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Bill not found' });
    }
    const orgId = resolveStrictOrgId(req);
    const ledgers = orgId ? await LedgerEntry.find({ orgId, $or: [
      { transactionId: String(doc._id), transactionType: 'Bill' },
      ...(doc.reversal ? [{ _id: doc.reversal.ledgerEntryId, transactionType: 'BillReversal' as const }] : [])
    ] }).lean() : [];
    const accountIds = ledgers.flatMap(entry => entry.lines.map(line => String(line.accountId)))
      .filter(id => mongoose.isValidObjectId(id));
    const accounts = orgId && accountIds.length
      ? await ChartOfAccount.find({ orgId, _id: { $in: accountIds } }).select('accountName').lean()
      : [];
    const names = new Map(accounts.map(account => [String(account._id), account.accountName]));
    const withAccountNames = (entry: (typeof ledgers)[number] | undefined) => entry ? {
      ...entry, lines: entry.lines.map(line => ({
        ...line, accountName: names.get(String(line.accountId)) || String(line.accountId)
      }))
    } : null;
    const ledger = ledgers.find(entry => entry.transactionType === 'Bill');
    const reversalLedger = ledgers.find(entry => entry.transactionType === 'BillReversal');
    const canReverse = Boolean(orgId && doc.matchedReceiptBill && doc.status === 'Open' && await getPurchaseReversalActor(req, orgId, 'bills'));
    const reversalBlocker = canReverse && orgId
      ? ledger ? await matchedBillReversalBlocker(orgId, doc) : 'Reconcile the original ledger entry before reversing this bill'
      : null;
    res.status(200).json({
      success: true,
      data: {
        ...doc.toObject(),
        ledger: withAccountNames(ledger),
        reversalLedger: withAccountNames(reversalLedger),
        reversalEligibility: { authorized: canReverse, blocker: reversalBlocker }
      }
    });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const updateBill = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const user = (req as any).user;
    const userId = user?._id?.toString() || user?.id || requestContext.getStore()?.userId;

    const originalBill = await Bill.findOne(scopedIdFilter(String(req.params.id), orgId));
    if (!originalBill) return res.status(404).json({ success: false, message: 'Bill not found' });
    if (Object.keys(req.body || {}).some(key => key.startsWith('$') || key.includes('.') || ['orgId', 'companyId', 'tenantId', '_id'].includes(key) &&
      String(req.body[key]) !== String(originalBill.get(key) || ''))) {
      return res.status(409).json({ success: false, message: 'Bill ownership and source identity cannot be changed through the bill form' });
    }
    if (await LedgerEntry.exists({ orgId, transactionId: String(originalBill._id) }) || !['Draft', 'Pending Approval'].includes(originalBill.status)) {
      const changed = Object.keys(req.body || {}).filter(key => key !== 'source' && key !== 'notes');
      if (changed.length) return res.status(409).json({ success: false, message: 'Issued bills retain their financial snapshot. Use payment, credit or reversal workflows to correct them' });
      const updated = await mongoose.connection.transaction(async session => {
        await lockAccountingState(orgId, session);
        return Bill.findOneAndUpdate(scopedIdFilter(String(originalBill._id), orgId), { $set: { notes: req.body.notes ?? originalBill.notes } }, { session, runValidators: true, returnDocument: 'after' });
      });
      return res.json({ success: true, data: updated });
    }
    if (originalBill.matchedReceiptBill) {
      return res.status(409).json({ success: false, message: 'A matched bill can only be changed by its approval or payment workflow' });
    }
    if (hasManagedMatchFields(req.body || {})) {
      return res.status(400).json({ success: false, message: 'Receipt matching fields are set by the matching workflow' });
    }
    await verifyBillPurchaseOrder(req, orgId, req.body.purchaseOrderId || originalBill.purchaseOrderId,
      req.body.orderNumber || originalBill.orderNumber, req.body.vendorId || originalBill.vendorId);

    if (req.body.status === 'Pending Approval' || req.body.approvalStatus === 'Pending') {
      let roleId = requestContext.getStore()?.roleId;

      await ApprovalWorkflowService.submitForApproval({
        orgId,
        module: 'bills',
        documentId: req.params.id as string,
        documentNumber: req.body.billNumber || originalBill?.billNumber,
        amount: Number(req.body.totalAmount ?? originalBill?.totalAmount ?? 0),
        customerOrVendorName: req.body.vendorName,
        requestedBy: userId || 'system',
        requestedByName: user?.displayName || user?.name || user?.email,
        creatorRoleId: roleId
      });
      req.body.status = 'Pending Approval';
      req.body.approvalStatus = 'Pending';
    }

    const tenantFilter = buildTenantFilter(req);
    const doc = await Bill.findOneAndUpdate({ _id: req.params.id, ...tenantFilter }, req.body, {
      new: true,
      runValidators: true
    });
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Bill not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const deleteBill = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const target = { _id: req.params.id, ...tenantFilter };
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Authenticated workspace is required' });
    const doc = await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const current = await Bill.findOne(target).session(session);
      if (!current) return null;
      if (current.status !== 'Draft' || current.matchedReceiptBill || current.approvalStatus === 'Pending' ||
        await LedgerEntry.exists({ orgId, transactionId: String(current._id) }).session(session))
        throw Object.assign(new Error('Only unposted drafts can be deleted. Retain issued bills and use the reversal workflow'), { statusCode: 409 });
      return Bill.findOneAndDelete(target, { session });
    });
    if (!doc) {
      if (await Bill.exists({ ...target, matchedReceiptBill: true })) {
        return res.status(409).json({ success: false, message: 'Matched bills cannot be deleted' });
      }
      return res.status(404).json({ success: false, message: 'Bill not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

// @desc    Process Bill OCR
// @route   POST /api/v1/books/purchases/bills/ocr
export const processBillOCR = async (_req: any, res: any) => {
  res.status(501).json({ success: false, message: 'Document OCR is not configured. Enter actual supplier document values manually; no extraction or confidence score has been generated.' });
};
