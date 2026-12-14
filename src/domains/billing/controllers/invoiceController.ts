import LedgerEntry from '../../books/models/LedgerEntry';
import { requestContext } from '../../../context';
import { LedgerService } from '../../books/services/ledgerService';
import { PostingEngine } from '../../books/services/PostingEngine';
import { validateTransactionLock } from '../../books/services/transactionLockService';
import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Invoice from '../models/Invoice';
import SalesOrder from '../models/SalesOrder';
import PaymentReceived, { type IPaymentReceived } from '../models/PaymentReceived';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { UserOrganization } from '../../core/models/UserOrganization';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { WebhookDispatcherService } from '../services/WebhookDispatcherService';
import { billingInvoicePermissions } from './shipmentInvoiceController';
import { lockSalesOrderBilling, requiresShipmentBilling, shipmentBillingError } from '../services/ShipmentInvoiceService';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';

export const createInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (['recurringProfileId', 'billingPeriodStart', 'billingPeriodEnd'].some(field => Object.hasOwn(req.body, field))) {
      throw shipmentBillingError('Generate recurring invoices through their subscription profile.', 400);
    }
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const user = (req as any).user;
    const userId = user?._id?.toString() || user?.id || requestContext.getStore()?.userId;

    let invoiceNumber = req.body.invoiceNumber;
    if (invoiceNumber) {
      const existing = await Invoice.findOne({ invoiceNumber, orgId });
      if (existing) {
        return res.status(400).json({ success: false, message: `Invoice number ${invoiceNumber} already exists` });
      }
    }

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

    const requestedStatus = req.body.status || 'Draft';
    if (Object.hasOwn(req.body, 'shipmentId')) throw shipmentBillingError('Create shipment invoices from the shipment workflow.', 400);
    let finalStatus = requestedStatus;
    let finalApprovalStatus = 'Approved';

    if (requestedStatus === 'Draft') {
      finalStatus = 'Draft';
      finalApprovalStatus = 'Draft';
    } else {
      const evalResult = await ApprovalWorkflowService.evaluateApprovalNeed(
        orgId,
        'invoices',
        Number(req.body.total || 0),
        user,
        userRole
      );

      if (evalResult.requiresApproval) {
        finalStatus = 'Pending Approval';
        finalApprovalStatus = 'Pending';
      }
    }

    const newInvoice = new Invoice({
      ...req.body,
      status: finalStatus,
      approvalStatus: finalApprovalStatus,
      orgId,
      companyId: orgId
    });
    if (!newInvoice.salesOrderId) {
      const references = [newInvoice.referenceNumber, newInvoice.orderNumber].filter((value): value is string => Boolean(value));
      if (references.length) {
        const order = await SalesOrder.findOne({ ...buildTenantFilter(orgId), customer: newInvoice.customer,
          salesOrderNumber: { $in: references } }).select('_id');
        if (order) newInvoice.salesOrderId = order._id;
      }
    }
    const invoice = newInvoice.salesOrderId ? await mongoose.connection.transaction(async session => {
      const orderId = String(newInvoice.salesOrderId);
      if (!await lockSalesOrderBilling(orgId, orderId, session)) throw shipmentBillingError('Sales order not found.', 404);
      if (await requiresShipmentBilling(orgId, orderId, session)) {
        throw shipmentBillingError('Issue this invoice from the linked shipment to use eligible quantities.');
      }
      return new Invoice(newInvoice.toObject()).save({ session });
    }) : await newInvoice.save();
    
    try {
      await invoice.populate('customer');
    } catch (e) {}
    try {
      await invoice.populate('items.item');
    } catch (e) {}

    if (finalApprovalStatus === 'Pending') {
      try {
        await ApprovalWorkflowService.submitForApproval({
          orgId,
          module: 'invoices',
          documentId: invoice._id.toString(),
          documentNumber: invoice.invoiceNumber,
          amount: invoice.total,
          customerOrVendorName: (invoice.customer as any)?.displayName || (invoice.customer as any)?.name || 'Customer',
          requestedBy: userId || 'system',
          requestedByName: user?.displayName || user?.name || user?.email,
          creatorRoleId: roleId
        });
      } catch (apprErr) {
        console.error('Failed to submit approval request:', apprErr);
      }
    } else if (invoice.status !== 'Draft') {
      const payload = {
        invoiceId: invoice._id.toString(),
        companyId: orgId,
        customerId: invoice.customer?._id?.toString() || invoice.customer?.toString(),
        subTotal: invoice.subTotal || 0,
        taxTotal: invoice.taxTotal || 0,
        grandTotal: invoice.total || 0,
        invoiceDate: invoice.invoiceDate,
        invoiceNumber: invoice.invoiceNumber
      };

      try {
        await PostingEngine.handleEvent('INVOICE_APPROVED', payload);
      } catch (postErr) {
        console.error('Failed to post approved invoice to GL:', postErr);
      }

      try {
        await import('../../../core/events/eventBus').then(m => m.eventBus.emitAsync(m.EVENTS.INVOICE_CREATED, { invoice, companyId: orgId }));
      } catch (eventErr) {
        console.warn('Invoice eventBus error:', eventErr);
      }

      WebhookDispatcherService.dispatchBillingEvent(orgId, 'invoice.created', {
        crmClientId: (invoice as any).crmClientId,
        crmDealId: (invoice as any).crmDealId,
        customerId: invoice.customer?._id?.toString() || invoice.customer?.toString(),
        invoiceNumber: invoice.invoiceNumber,
        number: invoice.invoiceNumber,
        total: invoice.total,
        currency: (invoice as any).currency || 'INR',
        status: invoice.status
      }, { domain: 'billing', entityId: invoice._id.toString() }).catch(() => {});
    }

    res.status(201).json({ success: true, data: invoice });
  } catch (error: any) {
    require('fs').appendFileSync('d:/backend/error.log', new Date().toISOString() + ' ' + (error?.stack || error) + '\n');
    if (error?.code === 11000) {
      return res.status(400).json({ success: false, message: 'Invoice number already exists. Please choose a different number.' });
    }
    res.status(500).json({ success: false, message: error?.message || 'Internal server error while creating invoice' });
  }
};

export const getInvoices = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { ...tenantFilter };
    if (req.query.status) {
      filter.status = req.query.status;
    }
    const invoices = await Invoice.find(filter).populate('customer').populate('items.item').sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: invoices });
  } catch (error) {
    next(error);
  }
};

export const getInvoiceById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter = Object.keys(tenantFilter).length > 0 
      ? { _id: req.params.id, ...tenantFilter }
      : { _id: req.params.id };
    const invoice = await Invoice.findOne(filter).populate('customer').populate('items.item');
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }
    if (req.baseUrl.startsWith('/api/v1/billing/')) {
      const orgId = resolveStrictOrgId(req);
      const access = invoice.shipmentId && orgId ? await billingInvoicePermissions(req, orgId) : null;
      if (invoice.shipmentId && !access?.canView) throw shipmentBillingError('Billing Invoices permission is required.', 403);
      const receipts = await PaymentReceived.find({ ...tenantFilter, 'invoices.invoice': invoice._id, status: { $ne: 'Void' } })
        .select('paymentDate paymentNumber paymentMode invoices').sort({ paymentDate: -1 });
      const paymentAllocations = (receipts as IPaymentReceived[]).map(receipt => ({ id: receipt._id,
        number: receipt.paymentNumber, date: receipt.paymentDate, mode: receipt.paymentMode,
        amount: receipt.invoices.filter(line => String(line.invoice) === String(invoice._id))
          .reduce((sum, line) => sum + line.amountApplied, 0) }));
      return res.json({ success: true, data: { ...invoice.toObject(), paymentAllocations,
        shipmentCapabilities: invoice.shipmentId ? { void: access?.canVoid && invoice.status !== 'Pending Approval' } : undefined } });
    }
    res.status(200).json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
};

export const updateInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (['recurringProfileId', 'billingPeriodStart', 'billingPeriodEnd'].some(field => Object.hasOwn(req.body, field))) {
      throw shipmentBillingError('Recurring invoice source links are maintained by the subscription workflow.', 400);
    }
    const tenantFilter = buildTenantFilter(req);
    const originalInvoice = await Invoice.findOne({ _id: req.params.id, ...tenantFilter });
    if (!originalInvoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }
    if (originalInvoice.shipmentId || Object.hasOwn(req.body, 'shipmentId') ||
        (Object.hasOwn(req.body, 'salesOrderId') && String(req.body.salesOrderId || '') !== String(originalInvoice.salesOrderId || '')) ||
        Object.keys(req.body).some(key => key.startsWith('$'))) {
      throw shipmentBillingError('The shipment invoice and source links are controlled by the shipment workflow.');
    }

    const postingOrg = resolveStrictOrgId(req);
    const hasPosting = await LedgerEntry.exists({ orgId: postingOrg, transactionId: String(originalInvoice._id) });
    if (hasPosting || !['Draft', 'Pending Approval'].includes(originalInvoice.status)) {
      const fields = Object.keys(req.body).filter(key => key !== 'source');
      if (req.body.status !== 'Void' || fields.some(field => field !== 'status'))
        throw shipmentBillingError('Issued invoices retain their financial snapshot. Use a credit note or void the invoice before replacing it.');
      if (originalInvoice.balanceDue < originalInvoice.total)
        throw shipmentBillingError('Reverse applied receipts and credits before voiding the invoice.');
      const invoice = await mongoose.connection.transaction(async session => {
        const current = await Invoice.findOne({ _id: originalInvoice._id, ...tenantFilter }).session(session);
        if (!current || current.balanceDue < current.total) throw shipmentBillingError('Invoice settlement changed. Reload before voiding.');
        await LedgerService.voidTransaction(postingOrg!, String(current._id), new Date(), session);
        current.status = 'Void'; await current.save({ session }); return current;
      });
      return res.status(200).json({ success: true, data: invoice });
    }

    // Fix for Edge Case 3: Cannot void or edit if payments are applied
    if (originalInvoice.balanceDue < originalInvoice.total) {
      if (req.body.status === 'Void') {
        return res.status(400).json({ success: false, message: 'Cannot void an invoice that has payments applied. Delete payments first.' });
      }
    }

    if (req.body.total !== undefined) {
      // If we recalculate balance due, we should only do it for unpaid invoices
      if (originalInvoice.balanceDue === originalInvoice.total) {
        req.body.balanceDue = req.body.total;
      }
    }

    const orgId = resolveStrictOrgId(req) || (originalInvoice.orgId ? String(originalInvoice.orgId) : '');
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const user = (req as any).user;
    const userId = user?._id?.toString() || user?.id || requestContext.getStore()?.userId;

    // Check if status is transitioning to Pending Approval
    if (req.body.status === 'Pending Approval' || req.body.approvalStatus === 'Pending') {
      let roleId = requestContext.getStore()?.roleId;
      await ApprovalWorkflowService.submitForApproval({
        orgId,
        module: 'invoices',
        documentId: req.params.id as string,
        documentNumber: originalInvoice.invoiceNumber,
        amount: Number(req.body.total ?? originalInvoice.total),
        customerOrVendorName: (originalInvoice.customer as any)?.displayName || (originalInvoice.customer as any)?.name,
        requestedBy: userId || 'system',
        requestedByName: user?.displayName || user?.name || user?.email,
        creatorRoleId: roleId
      });
      req.body.status = 'Pending Approval';
      req.body.approvalStatus = 'Pending';
    }

    const invoice = await Invoice.findOneAndUpdate({ _id: req.params.id, ...tenantFilter }, req.body, { new: true, runValidators: true }).populate('customer').populate('items.item');
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

    if (originalInvoice.status !== 'Paid' && invoice.status === 'Paid') {
      WebhookDispatcherService.dispatchBillingEvent(orgId, 'invoice.paid', {
        crmClientId: (invoice as any).crmClientId,
        crmDealId: (invoice as any).crmDealId,
        customerId: (invoice.customer as any)?._id?.toString() || invoice.customer?.toString(),
        invoiceNumber: invoice.invoiceNumber,
        number: invoice.invoiceNumber,
        total: invoice.total,
        amount: invoice.total,
        currency: (invoice as any).currency || 'INR',
        status: 'Paid'
      }, { domain: 'billing', entityId: invoice._id.toString() }).catch(() => {});
    } else if (originalInvoice.status === 'Draft' && invoice.status !== 'Draft' && invoice.status !== 'Void' && invoice.status !== 'Pending Approval') {
      WebhookDispatcherService.dispatchBillingEvent(orgId, 'invoice.created', {
        crmClientId: (invoice as any).crmClientId,
        crmDealId: (invoice as any).crmDealId,
        customerId: (invoice.customer as any)?._id?.toString() || invoice.customer?.toString(),
        invoiceNumber: invoice.invoiceNumber,
        number: invoice.invoiceNumber,
        total: invoice.total,
        currency: (invoice as any).currency || 'INR',
        status: invoice.status
      }, { domain: 'billing', entityId: invoice._id.toString() }).catch(() => {});
    }

    if (invoice.status === 'Void') {
      await LedgerService.voidTransaction(orgId, invoice._id.toString(), new Date());
    } else if (invoice.status !== 'Draft' && invoice.status !== 'Pending Approval') {
      const adjustment = invoice.adjustment || 0;
      await LedgerService.postTransaction(orgId, invoice._id.toString(), 'Invoice', invoice.invoiceDate, [
        { accountId: invoice.accountsReceivable || 'Accounts Receivable', debit: invoice.total, contactId: invoice.customer?._id?.toString() || invoice.customer?.toString() },
        { accountId: 'Sales Income', credit: invoice.subTotal || 0 },
        { accountId: 'Tax Payable', credit: invoice.taxTotal || 0 },
        { accountId: 'Discount Given', debit: invoice.discount || 0 },
        { accountId: 'Adjustment', credit: adjustment > 0 ? adjustment : 0, debit: adjustment < 0 ? Math.abs(adjustment) : 0 }
      ]);
    }

    res.status(200).json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
};

export const deleteInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const originalInvoice = await Invoice.findOne({ _id: req.params.id, ...tenantFilter });
    if (!originalInvoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }
    if (originalInvoice.recurringProfileId) throw shipmentBillingError('Keep recurring invoices in billing-period history. Void the invoice when cancelling its amount.');
    if (originalInvoice.shipmentId) throw shipmentBillingError('Void the issued shipment invoice to reverse its accounting.');

    const orgId = resolveStrictOrgId(req);
    await mongoose.connection.transaction(async session => {
      const current = await Invoice.findOne({ _id: originalInvoice._id, ...tenantFilter }).session(session);
      if (!current || current.status !== 'Draft' || await LedgerEntry.exists({ orgId, transactionId: String(current._id) }).session(session))
        throw shipmentBillingError('Only unposted drafts can be deleted. Void issued invoices to retain accounting history.');
      await Invoice.deleteOne({ _id: current._id, status: 'Draft', ...tenantFilter }, { session });
    });

    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    next(error);
  }
};

import { InvoiceConsolidationService } from '../services/InvoiceConsolidationService';
import { PaymentPredictionService } from '../services/PaymentPredictionService';

export const consolidateInvoices = async (req: Request, res: Response) => {
    try {
        const { customerId, invoiceIds } = req.body;
        const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
        const app = req.baseUrl.includes('/billing/') ? 'billing' : req.baseUrl.includes('/inventory/') ? 'inventory' : 'books';
        if (!orgId || !actor || !actor.isAdmin && ((actor.permissions.apps as any)?.[app] !== true || actor.permissions[app]?.sales?.invoices?.create !== true)) return res.status(403).json({ message: 'Verified workspace and actual invoice create permission are required' });
        const consolidated = await InvoiceConsolidationService.consolidateInvoices(orgId, customerId, invoiceIds, actor.id);
        res.status(201).json({ success: true, data: consolidated });
    } catch (e: any) {
        res.status(400).json({ success: false, message: e.message });
    }
};

export const analyzeRisk = async (req: Request, res: Response) => {
    try {
        const analysis = await PaymentPredictionService.analyzeInvoiceRisk(req.params.id as string);
        res.status(200).json({ success: true, data: analysis });
    } catch (e: any) {
        res.status(400).json({ success: false, message: e.message });
    }
};

export const sendInvoiceEmail = async (req: Request, res: Response) => {
  const { dispatchDocumentByEmail } = await import('./documentEmailController');
  return dispatchDocumentByEmail('invoice', req, res);
};
