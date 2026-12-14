import { Request, Response, NextFunction } from 'express';
import RecurringInvoice from '../models/RecurringInvoice';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { WebhookDispatcherService } from '../services/WebhookDispatcherService';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { generateDueSubscriptionInvoice } from '../services/SubscriptionRenewalService';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { applySourceTax } from '../../books/services/SourceTaxPlugin';

async function subscriptionAccess(req: Request, action: 'view' | 'create' | 'edit' | 'delete') {
  const orgId = resolveStrictOrgId(req);
  const actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  if (!orgId || !actor) throw Object.assign(new Error('An authenticated workspace is required'), { statusCode: 401 });
  const product = req.baseUrl.includes('/billing/') ? 'billing' : req.baseUrl.includes('/inventory/') ? 'inventory' : 'books';
  const permissions = actor.permissions[product]?.sales;
  const allowed = actor.isAdmin || permissions?.subscriptions?.[action] || permissions?.recurring_invoices?.[action];
  if (!allowed) throw Object.assign(new Error('Subscription ' + action + ' permission is required'), { statusCode: 403 });
  return { orgId, actor, product };
}

function editableSubscription(input: Record<string, unknown>) {
  const fields = ['sourceTaxInput', 'currency', 'profileName', 'customer', 'repeatEvery', 'startsOn', 'endsOn', 'neverExpires', 'paymentTerms',
    'status', 'items', 'subTotal', 'discountType', 'discountValue', 'discount', 'taxWithheldType',
    'taxWithheldAmount', 'adjustment', 'taxTotal', 'total', 'salesperson', 'projectName', 'projectDetails',
    'subject', 'attachments', 'notes', 'terms'];
  return Object.fromEntries(fields.filter(field => Object.hasOwn(input, field)).map(field => [field, input[field]]));
}

const getTenantFilter = (req: Request) => {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  return buildTenantFilter(orgId);
};

export const createRecurringInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor, product } = await subscriptionAccess(req, 'create');
    if (req.body.sourceTaxInput) await applySourceTax({ ...editableSubscription(req.body), orgId, invoiceDate: req.body.startsOn }, 'Invoice');
    const recurringInvoice = await RecurringInvoice.create({
      ...editableSubscription(req.body || {}),
      companyId: orgId,
      orgId: orgId,
      createdBy: actor.id,
      source: product,
      activatedAt: req.body.status === 'Active' ? new Date() : undefined
    });
    const populated = await RecurringInvoice.findById(recurringInvoice._id).populate('customer').populate('items.item');
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

export const getRecurringInvoices = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await subscriptionAccess(req, 'view');
    const filter = getTenantFilter(req);
    const recurringInvoices = await RecurringInvoice.find(filter)
      .populate('customer')
      .populate('items.item')
      .sort({ createdAt: -1 });

    const enriched = recurringInvoices.map((inv: any) => {
      const obj = inv.toObject ? inv.toObject() : inv;
      if (!obj.total && obj.amount) obj.total = obj.amount;
      if (!obj.amount && obj.total) obj.amount = obj.total;
      if (!obj.startsOn && obj.startDate) obj.startsOn = obj.startDate;
      if (!obj.repeatEvery && obj.frequency) obj.repeatEvery = obj.frequency;
      if (obj.customer && typeof obj.customer === 'object') {
        obj.customerName = obj.customer.displayName || obj.customer.companyName || obj.customer.name;
      }
      return obj;
    });

    res.status(200).json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    next(error);
  }
};

export const getRecurringInvoiceById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await subscriptionAccess(req, 'view');
    const filter = { _id: req.params.id, ...getTenantFilter(req) };
    const recurringInvoice = await RecurringInvoice.findOne(filter)
      .populate('customer')
      .populate('items.item');
      
    if (!recurringInvoice) {
      return res.status(404).json({ success: false, message: 'Recurring Invoice not found' });
    }
    const obj: any = recurringInvoice.toObject ? recurringInvoice.toObject() : recurringInvoice;
    if (!obj.total && obj.amount) obj.total = obj.amount;
    if (!obj.startsOn && obj.startDate) obj.startsOn = obj.startDate;
    if (!obj.repeatEvery && obj.frequency) obj.repeatEvery = obj.frequency;
    if (obj.customer && typeof obj.customer === 'object') {
      obj.customerName = obj.customer.displayName || obj.customer.companyName || obj.customer.name;
    }
    res.status(200).json({ success: true, data: obj });
  } catch (error) {
    next(error);
  }
};

export const updateRecurringInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await subscriptionAccess(req, 'edit');
    const filter = { _id: req.params.id, ...getTenantFilter(req) };
    const prevDoc = await RecurringInvoice.findOne(filter).lean();
    if (!prevDoc) return res.status(404).json({ success: false, message: 'Recurring Invoice not found' });
    if (req.body.status === 'Draft' && (prevDoc.status !== 'Draft' || prevDoc.activatedAt)) {
      return res.status(409).json({ success: false, message: 'An activated subscription must retain its billing history. Stop it to end recurring billing.' });
    }
    const values = editableSubscription(req.body || {});
    const taxSource = { ...prevDoc, ...values, orgId, invoiceDate: values.startsOn || prevDoc.startsOn };
    if (taxSource.sourceTaxInput) await applySourceTax(taxSource, 'Invoice');
    if (prevDoc.billingCycle && ['customer', 'startsOn', 'repeatEvery'].some(field =>
      Object.hasOwn(values, field) && String(values[field]) !== String(prevDoc[field]))) {
      return res.status(409).json({ success: false, message: 'Create a new profile to change the customer or billing schedule after invoicing starts.' });
    }
    if (req.body.status === 'Active' && !prevDoc.activatedAt) values.activatedAt = new Date();
    const recurringInvoice = await RecurringInvoice.findOneAndUpdate({ ...filter, updatedAt: prevDoc.updatedAt }, { $set: values }, {
      returnDocument: 'after',
      runValidators: true
    }).populate('customer').populate('items.item');

    if (!recurringInvoice) {
      return res.status(409).json({ success: false, message: 'The subscription changed. Refresh before saving again.' });
    }

    if (orgId && prevDoc?.status !== 'Stopped' && recurringInvoice.status === 'Stopped') {
      WebhookDispatcherService.dispatchBillingEvent(orgId, 'subscription.cancelled', {
        crmClientId: (recurringInvoice as any).crmClientId,
        crmDealId: (recurringInvoice as any).crmDealId,
        customerId: (recurringInvoice.customer as any)?._id?.toString() || recurringInvoice.customer?.toString(),
        number: recurringInvoice.profileName,
        total: recurringInvoice.total,
        status: 'Cancelled'
      }, { domain: 'billing', entityId: recurringInvoice._id.toString() }).catch(() => {});
    }

    res.status(200).json({ success: true, data: recurringInvoice });
  } catch (error) {
    next(error);
  }
};

export const generateSubscriptionRenewal = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor, product } = await subscriptionAccess(req, 'edit');
    if (!actor.isAdmin && !actor.permissions[product]?.sales?.invoices?.create) {
      return res.status(403).json({ success: false, message: 'Invoice create permission is required.' });
    }
    const result = await generateDueSubscriptionInvoice(orgId, String(req.params.id), actor.id, async () => {
      if (!workspaceHasProduct(req, product === 'books' ? 'accounts' : product)) {
        throw Object.assign(new Error('Activate the owning product before renewal.'), { statusCode: 403 });
      }
    });
    res.json({ success: true, data: { invoiceId: result.invoice?._id, nextRunAt: result.nextRunAt,
      status: result.invoice?.status, message: result.invoice ? 'Renewal invoice created for review.' : 'The next billing period is not due.' } });
  } catch (error) { next(error); }
};

export const deleteRecurringInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await subscriptionAccess(req, 'delete');
    const filter = { _id: req.params.id, ...getTenantFilter(req) };
    const recurringInvoice = await RecurringInvoice.findOneAndDelete({ ...filter, status: 'Draft', activatedAt: { $exists: false } });
    if (!recurringInvoice) {
      if (await RecurringInvoice.exists(filter)) return res.status(409).json({ success: false, message: 'Stop the subscription to preserve its billing history.' });
      return res.status(404).json({ success: false, message: 'Recurring Invoice not found' });
    }
    res.status(200).json({ success: true, message: 'Recurring Invoice deleted successfully' });
  } catch (error) {
    next(error);
  }
};
