import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { eventBus, EVENTS } from '../core/events/eventBus';
import Customer from '../domains/billing/models/Customer';
import Employee from '../domains/books/models/Employee';
import Quote from '../domains/billing/models/Quote';
import { CrmIntegrationConfig } from '../core/models/WebhookSubscription';
import { verifyCapyngenToken } from '../core/middlewares/hrmsAuth';
import { normalizeEntitlementProduct, getEntitlementsByProduct } from '../core/middlewares/entitlements';
import { resolveStrictOrgId } from '../core/utils/tenantFilter';
import { getWorkspaceActor } from '../core/services/workspaceActor';

const router = Router();
const REPLAY_WINDOW_SECONDS = 300; // 5 minutes

const parseSignatureHeader = (sigHeader: string): { t: string; v1: string } | null => {
  const parts = String(sigHeader || '').split(',').map((s) => s.trim());
  let t = '';
  let v1 = '';
  for (const part of parts) {
    if (part.startsWith('t=')) t = part.slice(2);
    else if (part.startsWith('v1=')) v1 = part.slice(3);
  }
  if (!t || !v1) return null;
  return { t, v1 };
};

const timingSafeHexEqual = (aHex: string, bHex: string): boolean => {
  try {
    const a = Buffer.from(aHex, 'hex');
    const b = Buffer.from(bHex, 'hex');
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
};

/**
 * Accepts either HMAC-signed CRM webhooks (X-CRM-Signature) OR standard verified JWTs.
 * If X-CRM-Signature is present, strictly verifies signature, org, and 5-minute replay window.
 */
const verifyCrmOrJwtAuth = async (req: Request, res: Response, next: NextFunction) => {
  const sigHeader = req.headers['x-crm-signature'] as string | undefined;
  if (!sigHeader) {
    return verifyCapyngenToken(req, res, next);
  }

  const parsed = parseSignatureHeader(sigHeader);
  if (!parsed) {
    return res.status(401).json({ success: false, message: 'Invalid X-CRM-Signature format' });
  }

  const tsNum = Number(parsed.t);
  const tsHeader = req.headers['x-crm-timestamp'] as string | undefined;
  if (!Number.isFinite(tsNum) || (tsHeader && String(tsHeader) !== String(parsed.t))) {
    return res.status(401).json({ success: false, message: 'Invalid or mismatched X-CRM-Timestamp' });
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > REPLAY_WINDOW_SECONDS) {
    return res.status(401).json({ success: false, message: 'Webhook timestamp outside 5-minute tolerance' });
  }

  const companyId = String(
    req.headers['x-crm-org'] ||
    req.headers['x-org-id'] ||
    req.headers['x-company-id'] ||
    req.body?.companyId ||
    req.body?.orgId ||
    ''
  ).trim();

  if (!companyId) {
    return res.status(401).json({ success: false, message: 'Missing organization identifier for signature check' });
  }

  const config: any = await CrmIntegrationConfig.findOne({ orgId: companyId }).lean();
  if (config && config.enabled === false) {
    return res.status(401).json({ success: false, message: 'CRM integration link is disabled for this organization' });
  }

  const secret = config?.crmSigningSecret || process.env.CRM_WEBHOOK_SECRET || '';
  if (!secret) {
    return res.status(401).json({ success: false, message: 'CRM webhook signing secret not configured for this organization' });
  }

  // The signature covers the body, not the headers. With the shared fallback secret the signed
  // body must therefore name the workspace, or a delivery could be redirected by its header.
  const bodyCompanyId = String(req.body?.companyId || req.body?.orgId || '').trim();
  if (bodyCompanyId ? bodyCompanyId !== companyId : !config?.crmSigningSecret) {
    return res.status(401).json({ success: false, message: 'Signed payload does not match the target organization' });
  }

  const rawBody = (req as any).rawBody ?? JSON.stringify(req.body ?? {});
  const expected = crypto.createHmac('sha256', secret).update(`${parsed.t}.${rawBody}`).digest('hex');

  if (!timingSafeHexEqual(expected, parsed.v1)) {
    return res.status(401).json({ success: false, message: 'Invalid CRM webhook signature' });
  }

  (req as any).crmVerifiedOrgId = companyId;
  next();
};

/**
 * Binds the request to its verified workspace: the signed CRM organization or the session's own company.
 * A different company named in the payload is rejected instead of being written to.
 */
export const validateIntegrationPayload = (req: Request, res: Response, next: NextFunction) => {
  const companyId = (req as any).crmVerifiedOrgId || (req as any).org?._id;
  if (!companyId) {
    return res.status(401).json({ success: false, message: 'Verified organization context is required' });
  }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ success: false, message: 'A JSON object payload is required' });
  }
  if ([req.body.companyId, req.body.orgId].some(value => value && String(value) !== String(companyId))) {
    return res.status(403).json({ success: false, message: 'The payload belongs to a different organization' });
  }
  req.body.companyId = String(companyId);
  req.body.orgId = String(companyId);
  next();
};

/** Signed CRM deliveries are trusted; a signed-in user also needs a role permission in one of the products. */
const requireIntegrationRole = (action: 'create' | 'edit' | null, ...paths: string[]) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if ((req as any).crmVerifiedOrgId) return next();
      const actor = await getWorkspaceActor(req, String((req as any).org?._id || ''));
      const permissions = actor?.permissions as Record<string, any> | undefined;
      const allowed = actor?.isAdmin || action !== null && paths.some(path => {
        const entry = path.split('.').reduce<any>((value, key) => value?.[key], permissions);
        return entry?.[action] === true || entry?.full === true;
      });
      if (allowed) return next();
      return res.status(403).json({ success: false, message: 'Your workspace role does not allow this integration action' });
    } catch (error) { next(error); }
  };

/**
 * Enforces that the company has at least one Finance ERP product (Books/Accounts, Billing, Inventory).
 * Returns 403 when an explicit activeProducts list excludes all Finance ERP products.
 */
const checkErpFinanceEntitlement = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = String(req.body.companyId || '');
    const orgObjId = mongoose.isValidObjectId(companyId) ? new mongoose.Types.ObjectId(companyId) : null;

    const subscription: any =
      (orgObjId ? await mongoose.connection.collection('subscriptions').findOne({ companyId: orgObjId }) : null) ||
      (orgObjId ? await mongoose.connection.collection('subscriptions').findOne({ orgId: orgObjId }) : null) ||
      (await mongoose.connection.collection('subscriptions').findOne({ companyId })) ||
      (await mongoose.connection.collection('subscriptions').findOne({ orgId: companyId }));

    let products: string[] = Array.isArray(subscription?.activeProducts)
      ? subscription.activeProducts
      : Array.isArray(subscription?.products)
      ? subscription.products
      : [];

    if (products.length === 0 && orgObjId) {
      const company: any = await mongoose.connection.collection('companyprofiles').findOne({ _id: orgObjId }).catch(() => null);
      if (company?.subdomain) {
        try {
          const ent = await getEntitlementsByProduct(company.subdomain, 'accounts');
          if (Array.isArray(ent.data?.products) && ent.data.products.length > 0) {
            products = ent.data.products;
          }
        } catch {}
      }
    }

    if (products.length > 0) {
      const normalized = products.map((p) => normalizeEntitlementProduct(p));
      const hasFinance = normalized.some((p) => ['accounts', 'billing', 'inventory'].includes(p));
      if (!hasFinance) {
        return res.status(403).json({
          success: false,
          message: 'Product not purchased: workspace does not have Books, Billing, or Inventory active.',
        });
      }
    }

    next();
  } catch {
    next();
  }
};

/**
 * Admin configuration routes to store/inspect per-company CRM webhook signing secret (whsec_crm_...).
 * Never exposes secret values in GET responses.
 */
router.get('/crm/config', verifyCapyngenToken, async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });

    const config: any = await CrmIntegrationConfig.findOne({ orgId }).select('orgId enabled updatedAt').lean();
    res.json({
      success: true,
      data: {
        orgId,
        enabled: config ? Boolean(config.enabled) : false,
        configured: Boolean(config),
        updatedAt: config?.updatedAt || null,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put('/crm/config', verifyCapyngenToken, requireIntegrationRole(null), async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });

    const { signingSecret, enabled } = req.body;
    const update: any = {};
    if (typeof enabled === 'boolean') update.enabled = enabled;
    if (typeof signingSecret === 'string' && signingSecret.trim()) {
      update.crmSigningSecret = signingSecret.trim();
    }

    const existing = await CrmIntegrationConfig.findOne({ orgId });
    if (!existing && !update.crmSigningSecret) {
      return res.status(400).json({ success: false, message: 'signingSecret (whsec_crm_...) is required when configuring CRM integration' });
    }

    const saved = await CrmIntegrationConfig.findOneAndUpdate(
      { orgId },
      { $set: update, $setOnInsert: { orgId } },
      { upsert: true, new: true }
    );

    res.json({
      success: true,
      message: 'CRM integration settings saved',
      data: {
        orgId: saved.orgId,
        enabled: saved.enabled,
        configured: Boolean(saved.crmSigningSecret),
        updatedAt: saved.updatedAt,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/crm/config', verifyCapyngenToken, requireIntegrationRole(null), async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });

    const { signingSecret, enabled } = req.body;
    if (!signingSecret || !String(signingSecret).trim()) {
      return res.status(400).json({ success: false, message: 'signingSecret (whsec_crm_...) is required' });
    }

    const saved = await CrmIntegrationConfig.findOneAndUpdate(
      { orgId },
      {
        $set: {
          crmSigningSecret: String(signingSecret).trim(),
          ...(typeof enabled === 'boolean' ? { enabled } : { enabled: true }),
        },
        $setOnInsert: { orgId },
      },
      { upsert: true, new: true }
    );

    res.json({
      success: true,
      message: 'CRM signing secret configured',
      data: { orgId: saved.orgId, enabled: saved.enabled, configured: true },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * Endpoint for HRMS to call when Payroll is finalized.
 */
router.post('/hrms/payroll-finalized', verifyCapyngenToken, validateIntegrationPayload, requireIntegrationRole('create', 'books.accountant.manual_journals'), async (req: Request, res: Response) => {
  try {
    const { companyId, payrollMonth, totalSalary } = req.body;
    if (!totalSalary || typeof totalSalary !== 'number' || totalSalary <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid totalSalary amount. Must be a positive number.' });
    }

    await eventBus.emitAsync(EVENTS.PAYROLL_FINALIZED, { payrollData: req.body, companyId });

    res.status(200).json({
      success: true,
      message: `Payroll finalized for ${payrollMonth || 'the month'}. Journal entry generated successfully in Books.`,
    });
  } catch (error: any) {
    console.error('[Integration Error] HRMS Payroll:', error.message);
    res.status(500).json({ success: false, message: 'Failed to process payroll in Books', error: error.message });
  }
});

/**
 * Endpoint for CRM to call when a Deal is Won.
 * Supports X-CRM-Signature HMAC auth + Idempotency-Key / crmDealId deduplication.
 */
router.post('/crm/deal-won', verifyCrmOrJwtAuth, validateIntegrationPayload, requireIntegrationRole('create', 'books.sales.quotes', 'billing.sales.quotes'), checkErpFinanceEntitlement, async (req: Request, res: Response) => {
  try {
    const { companyId, dealName, dealAmount, crmDealId, crmClientId, currency } = req.body;
    let customerId = req.body.customerId || req.body.clientId;

    if (!dealAmount || typeof dealAmount !== 'number' || dealAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid dealAmount. Must be a positive number.' });
    }

    const headerIdem = (req.headers['idempotency-key'] as string || '').trim();
    const idempotencyKey = headerIdem || (crmDealId ? `crm_deal_${crmDealId}` : '');

    // Deduplicate retries using Idempotency-Key or crmDealId
    const dedupeOr: any[] = [];
    if (idempotencyKey) dedupeOr.push({ idempotencyKey });
    if (crmDealId) dedupeOr.push({ crmDealId: String(crmDealId) });
    if (dedupeOr.length > 0) {
      const existingQuote = await Quote.findOne({
        $or: [{ orgId: companyId }, { companyId }],
        $and: [{ $or: dedupeOr }],
      });
      if (existingQuote) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          message: 'Deal Won event already processed. Existing Quote preserved.',
          customerId: existingQuote.customer,
          quoteId: existingQuote._id,
          quoteNumber: existingQuote.quoteNumber,
        });
      }
    }

    const tenantScope = { $or: [{ orgId: companyId }, { companyId }] };

    // Resolve customer in order: customerId -> crmClientId -> customerEmail -> create new
    let resolvedCustomer: any = null;
    if (customerId && mongoose.Types.ObjectId.isValid(customerId)) {
      resolvedCustomer = await Customer.findOne({ _id: new mongoose.Types.ObjectId(customerId), ...tenantScope });
    }
    if (!resolvedCustomer && crmClientId) {
      resolvedCustomer = await Customer.findOne({ ...tenantScope, crmClientId: String(crmClientId) });
    }
    if (!resolvedCustomer && req.body.customerEmail) {
      const escapedEmail = String(req.body.customerEmail).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      resolvedCustomer = await Customer.findOne({
        ...tenantScope,
        email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') },
      });
    }

    if (resolvedCustomer) {
      if (crmClientId && !resolvedCustomer.crmClientId) {
        resolvedCustomer.crmClientId = String(crmClientId);
        await resolvedCustomer.save().catch(() => {});
      }
      customerId = resolvedCustomer._id;
    } else {
      const newCustomer = new Customer({
        orgId: companyId,
        companyId,
        ...(crmClientId ? { crmClientId: String(crmClientId) } : {}),
        name: req.body.customerName || req.body.clientName || dealName || 'CRM Inbound Customer',
        displayName: req.body.customerName || req.body.clientName || dealName || 'CRM Inbound Customer',
        companyName: req.body.customerName || req.body.clientName || '',
        email: req.body.customerEmail || `client-${Date.now()}@inbound-crm.com`,
        phone: req.body.customerPhone || '',
        currency: currency || 'INR',
        source: 'crm',
        status: 'Active',
        isActive: true,
      });
      await newCustomer.save();
      customerId = newCustomer._id;
    }

    req.body.customerId = customerId;
    req.body.idempotencyKey = idempotencyKey;

    const eventPayload: { dealData: any; companyId: string; createdQuoteOut?: any } = {
      dealData: req.body,
      companyId,
    };
    await eventBus.emitAsync(EVENTS.CRM_DEAL_WON, eventPayload);

    res.status(200).json({
      success: true,
      message: 'Deal Won event received. Draft Quote generated successfully in Billing.',
      customerId,
      quoteId: eventPayload.createdQuoteOut?._id,
      quoteNumber: eventPayload.createdQuoteOut?.quoteNumber,
    });
  } catch (error: any) {
    console.error('[Integration Error] CRM Deal Won:', error.message);
    res.status(500).json({ success: false, message: 'Failed to process deal in Billing', error: error.message });
  }
});

/**
 * Endpoint for CRM to sync contacts/clients into ERP Customer directory.
 * Matches by crmClientId first, then email; enforces updatedAt freshness and inactive normalization.
 */
router.post('/crm/contact-sync', verifyCrmOrJwtAuth, validateIntegrationPayload, requireIntegrationRole('create', 'books.sales.customers', 'billing.sales.customers', 'inventory.sales.customers'), checkErpFinanceEntitlement, async (req: Request, res: Response) => {
  try {
    const {
      companyId,
      crmClientId,
      name,
      email,
      phone,
      company,
      address,
      billingAddress,
      gstin,
      taxId,
      currency,
      paymentTerms,
      contacts,
      status,
      updatedAt,
    } = req.body;

    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Customer name and email are required' });
    }

    const tenantScope = { $or: [{ orgId: companyId }, { companyId }] };

    // Match priority: crmClientId first so email edits update the existing record rather than duplicating
    let customer: any = null;
    if (crmClientId) {
      customer = await Customer.findOne({ ...tenantScope, crmClientId: String(crmClientId) });
    }
    if (!customer) {
      const escapedEmail = String(email).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      customer = await Customer.findOne({
        ...tenantScope,
        email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') },
      });
    }

    const incomingUpdatedAt = updatedAt ? new Date(updatedAt) : null;
    const isIncomingDateValid = incomingUpdatedAt && !Number.isNaN(incomingUpdatedAt.getTime());

    // Staleness guard: ignore older out-of-order deliveries
    if (customer && isIncomingDateValid && customer.crmUpdatedAt) {
      const storedTime = new Date(customer.crmUpdatedAt).getTime();
      if (!Number.isNaN(storedTime) && incomingUpdatedAt!.getTime() < storedTime) {
        return res.status(200).json({
          success: true,
          staleIgnored: true,
          message: 'Ignored stale contact-sync payload',
          customer,
        });
      }
    }

    const crmEventHeader = String(req.headers['x-crm-event'] || req.body?.event || '').toLowerCase();
    const isArchived =
      String(status || '').trim().toLowerCase() === 'inactive' ||
      crmEventHeader === 'client.archived';

    const streetLine = billingAddress?.street || billingAddress?.street1 || address || '';
    const country = billingAddress?.country || '';
    const mappedContacts = Array.isArray(contacts)
      ? contacts.map((c: any) => ({
          firstName: c.firstName || '',
          lastName: c.lastName || '',
          email: c.email || '',
          phone: c.phone || '',
          isPrimary: Boolean(c.isPrimary),
        }))
      : undefined;

    if (customer) {
      if (crmClientId) customer.crmClientId = String(crmClientId);
      customer.name = name;
      customer.displayName = name;
      customer.email = email;
      if (phone !== undefined) customer.phone = phone;
      if (company) customer.companyName = company;
      if (gstin !== undefined) customer.gstin = gstin;
      if (taxId !== undefined || gstin !== undefined) customer.taxId = taxId || gstin;
      if (currency) customer.currency = currency;
      if (paymentTerms) customer.paymentTerms = paymentTerms;
      if (streetLine || country) {
        customer.billingAddress = {
          ...(customer.billingAddress || {}),
          ...(streetLine ? { street1: streetLine } : {}),
          ...(country ? { country } : {}),
        };
        customer.billingInfo = {
          ...(customer.billingInfo || {}),
          ...(streetLine ? { address: streetLine } : {}),
          ...(currency ? { currency } : {}),
          ...(paymentTerms ? { paymentTerms } : {}),
        };
      }
      if (mappedContacts) {
        customer.contactPersons = mappedContacts;
      }
      if (isArchived) {
        customer.status = 'Inactive';
        customer.isActive = false;
      } else if (status) {
        customer.status = 'Active';
        customer.isActive = true;
      }
      customer.source = 'crm';
      customer.crmUpdatedAt = isIncomingDateValid ? incomingUpdatedAt! : new Date();
      await customer.save();
    } else {
      customer = new Customer({
        orgId: companyId,
        companyId,
        ...(crmClientId ? { crmClientId: String(crmClientId) } : {}),
        name,
        displayName: name,
        email,
        phone: phone || '',
        companyName: company || name,
        ...(gstin ? { gstin } : {}),
        ...(taxId || gstin ? { taxId: taxId || gstin } : {}),
        currency: currency || 'INR',
        ...(paymentTerms ? { paymentTerms } : {}),
        ...(streetLine || country
          ? {
              billingAddress: { street1: streetLine, country },
              billingInfo: { address: streetLine, currency: currency || 'INR', paymentTerms: paymentTerms || '' },
            }
          : {}),
        ...(mappedContacts ? { contactPersons: mappedContacts } : {}),
        source: 'crm',
        status: isArchived ? 'Inactive' : 'Active',
        isActive: !isArchived,
        crmUpdatedAt: isIncomingDateValid ? incomingUpdatedAt! : new Date(),
      });
      await customer.save();
    }

    res.status(200).json({ success: true, message: 'Customer synced successfully', customer });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error syncing contact' });
  }
});

/**
 * Endpoint for HRMS to sync employees into Books / Project Timesheets directory
 */
router.post('/hrms/employee-sync', verifyCapyngenToken, validateIntegrationPayload, requireIntegrationRole('create', 'settings.users'), async (req: Request, res: Response) => {
  try {
    const { companyId, employeeCode, firstName, lastName, email, department, designation, costRate, billingRate } = req.body;
    if (!employeeCode || !email) {
      return res.status(400).json({ success: false, message: 'Employee code and email are required' });
    }

    let emp = await Employee.findOne({
      $and: [
        { $or: [{ orgId: companyId }, { companyId }] },
        { $or: [{ employeeCode }, { email }] },
      ],
    });

    const displayName = `${firstName || ''} ${lastName || ''}`.trim() || email.split('@')[0];

    if (emp) {
      emp.firstName = firstName || emp.firstName;
      emp.lastName = lastName || emp.lastName;
      emp.displayName = displayName;
      emp.department = department || emp.department;
      emp.designation = designation || emp.designation;
      if (costRate) emp.costRate = Number(costRate);
      if (billingRate) emp.billingRate = Number(billingRate);
      await emp.save();
    } else {
      emp = new Employee({
        orgId: companyId,
        companyId,
        employeeCode,
        firstName: firstName || displayName,
        lastName: lastName || '',
        displayName,
        email,
        department: department || 'General',
        designation: designation || 'Staff',
        status: 'Active',
        costRate: Number(costRate) || 500,
        billingRate: Number(billingRate) || 1200,
      });
      await emp.save();
    }

    res.status(200).json({ success: true, message: 'Employee synced successfully', employee: emp });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error syncing employee' });
  }
});

export default router;
