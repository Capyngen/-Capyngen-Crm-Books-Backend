import { requestContext } from '../../../context';
import { LedgerService } from '../../books/services/ledgerService';
import { PostingEngine } from '../../books/services/PostingEngine';
import { validateTransactionLock } from '../../books/services/transactionLockService';
import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Invoice from '../models/Invoice';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { UserOrganization } from '../../core/models/UserOrganization';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { WebhookDispatcherService } from '../services/WebhookDispatcherService';

export const createInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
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

    const invoice = await Invoice.create({
      ...req.body,
      status: finalStatus,
      approvalStatus: finalApprovalStatus,
      orgId,
      companyId: orgId
    });
    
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
    require('fs').appendFileSync('d:/backend/error.log', new Date().toISOString() + ' ' + ((error as any).stack || error) + '\n');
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
    res.status(200).json({ success: true, data: invoice });
  } catch (error) {
    require('fs').appendFileSync('d:/backend/error.log', new Date().toISOString() + ' ' + ((error as any).stack || error) + '\n');
    next(error);
  }
};

export const updateInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const originalInvoice = await Invoice.findOne({ _id: req.params.id, ...tenantFilter });
    if (!originalInvoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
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
      const cogsEstimate = (invoice.subTotal || 0) * 0.4;
      const adjustment = invoice.adjustment || 0;
      await LedgerService.postTransaction(orgId, invoice._id.toString(), 'Invoice', invoice.invoiceDate, [
        { accountId: invoice.accountsReceivable || 'Accounts Receivable', debit: invoice.total, contactId: invoice.customer?._id?.toString() || invoice.customer?.toString() },
        { accountId: 'Sales Income', credit: invoice.subTotal || 0 },
        { accountId: 'Tax Payable', credit: invoice.taxTotal || 0 },
        { accountId: 'Discount Given', debit: invoice.discount || 0 },
        { accountId: 'Adjustment', credit: adjustment > 0 ? adjustment : 0, debit: adjustment < 0 ? Math.abs(adjustment) : 0 },
        { accountId: 'Cost of Goods Sold', debit: cogsEstimate },
        { accountId: 'Inventory Asset', credit: cogsEstimate }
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

    // Fix for Edge Case 3: Cannot delete if payments are applied
    if (originalInvoice.balanceDue < originalInvoice.total) {
      return res.status(400).json({ success: false, message: 'Cannot delete an invoice that has payments applied. Delete payments first.' });
    }

    const invoice = await Invoice.findOneAndDelete({ _id: req.params.id, ...tenantFilter });
    const orgId = resolveStrictOrgId(req) || (originalInvoice.orgId ? String(originalInvoice.orgId) : '');
    
    await LedgerService.deleteTransaction(orgId, originalInvoice._id.toString());
    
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
        const consolidated = await InvoiceConsolidationService.consolidateInvoices(customerId, invoiceIds, 'system');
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
  try {
    const tenantFilter = buildTenantFilter(req);
    const invoice = await Invoice.findOne({ _id: req.params.id, ...tenantFilter }).populate('customer').populate('items.item');
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    const cust = invoice.customer as any;
    const recipientEmail = req.body.to || cust?.email;
    if (!recipientEmail) {
      return res.status(400).json({ success: false, message: 'No recipient email specified and customer has no email on file' });
    }

    const { emailService } = await import('../../../core/services/emailService');
    const originHeader = req.get('origin') || (req.get('host') ? `${req.protocol}://${req.get('host')}` : '');
    const baseUrl = (process.env.FRONTEND_URL || originHeader).replace(/\/$/, '');
    const { CustomerPortalService } = await import('../services/CustomerPortalService');
    const secureLink = cust?._id
      ? await CustomerPortalService.generateSecurePortalLink(String(cust._id), tenantFilter, baseUrl).catch(() => '')
      : '';
    const tokenParam = secureLink.includes('token=') ? secureLink.split('token=')[1] : '';
    const portalUrl = baseUrl
      ? `${baseUrl}/portal/invoices/pay/${invoice._id}${tokenParam ? `?token=${tokenParam}` : ''}`
      : '';
    const result = await emailService.sendInvoiceEmail({
      to: recipientEmail,
      customerName: cust?.displayName || cust?.name || 'Valued Customer',
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate,
      dueDate: invoice.dueDate,
      totalAmount: Number(invoice.total || 0),
      balanceDue: Number(invoice.balanceDue ?? invoice.total ?? 0),
      currency: invoice.currency || 'INR',
      portalUrl,
      items: (invoice.items || []).map((li: any) => ({
        name: li.item?.name || li.description || 'Line Item',
        quantity: li.quantity || 1,
        rate: li.rate || 0,
        amount: li.amount || 0
      }))
    });

    if (result.success) {
      if (invoice.status === 'Draft') {
        invoice.status = 'Sent';
      }
      invoice.dispatchStatus = 'Sent';
      await invoice.save();
      return res.status(200).json({
        success: true,
        message: `Invoice email successfully dispatched to ${recipientEmail}`,
        messageId: result.messageId
      });
    } else {
      return res.status(500).json({ success: false, message: result.error || 'Failed to dispatch email' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message || 'Internal server error while sending email' });
  }
};
