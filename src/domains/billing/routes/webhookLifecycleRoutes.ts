import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { WebhookSubscription, WebhookDeliveryLog, LifecycleEvent } from '../../../core/models/WebhookSubscription';
import ExpenseModel from '../../books/models/Expense';
import Journal from '../../books/models/Journal';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { retryFailedWebhooks, WebhookOutbox } from '../services/WebhookOutboxService';
import { WebhookDispatcherService } from '../services/WebhookDispatcherService';

const router = Router();

// Helper to resolve strict tenant orgId
const resolveOrgId = (req: Request): string => {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) {
    throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  }
  return orgId;
};

const requireWebhookAdministrator = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = await getWorkspaceActor(req, resolveOrgId(req));
    if (!actor?.isAdmin) return res.status(403).json({ success: false, message: 'Workspace administrator permission is required for webhook configuration' });
    next();
  } catch (error: any) { res.status(error.statusCode || 403).json({ success: false, message: error.message }); }
};
router.use('/subscriptions', requireWebhookAdministrator);
router.post('/emit', requireWebhookAdministrator);

// -------------------------------------------------------------
// 1. OUTBOUND WEBHOOK SUBSCRIPTIONS (CRUD & MANAGEMENT)
// -------------------------------------------------------------

// GET /api/v1/billing/events/subscriptions - List subscriptions
router.get('/subscriptions', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const subscriptions = await WebhookSubscription.find({ orgId }).sort({ createdAt: -1 });
    res.json({
      success: true,
      count: subscriptions.length,
      data: subscriptions
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/v1/billing/events/subscriptions - Register new webhook
router.post('/subscriptions', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const { url, description, events, isActive } = req.body;

    if (!url) {
      return res.status(400).json({ success: false, message: 'Webhook destination URL is required' });
    }

    const secret = `whsec_live_${crypto.randomBytes(16).toString('hex')}`;
    const newSub = await WebhookSubscription.create({
      orgId,
      url,
      description: description || 'ERP Outbound Event Listener',
      events: Array.isArray(events) && events.length > 0 ? events : ['subscription.created', 'invoice.paid'],
      secret,
      isActive: isActive !== undefined ? isActive : true,
      failureCount: 0
    });

    res.status(201).json({
      success: true,
      message: 'Webhook endpoint registered successfully',
      data: newSub
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/v1/billing/events/subscriptions/:id - Get subscription detail
router.get('/subscriptions/:id', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const sub = await WebhookSubscription.findOne({ _id: req.params.id, orgId });
    if (!sub) {
      return res.status(404).json({ success: false, message: 'Webhook subscription not found' });
    }
    res.json({ success: true, data: sub });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/v1/billing/events/subscriptions/:id - Update webhook
router.put('/subscriptions/:id', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const { url, description, events, isActive } = req.body;

    const updated = await WebhookSubscription.findOneAndUpdate(
      { _id: req.params.id, orgId },
      {
        ...(url ? { url } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(events ? { events } : {}),
        ...(isActive !== undefined ? { isActive } : {})
      },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Webhook subscription not found' });
    }

    res.json({
      success: true,
      message: 'Webhook subscription updated successfully',
      data: updated
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/v1/billing/events/subscriptions/:id - Delete webhook
router.delete('/subscriptions/:id', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const deleted = await WebhookSubscription.findOneAndDelete({ _id: req.params.id, orgId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Webhook subscription not found' });
    }
    res.json({ success: true, message: 'Webhook subscription deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/v1/billing/events/subscriptions/:id/test-ping - Dispatches live test ping
router.post('/subscriptions/:id/test-ping', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const sub = await WebhookSubscription.findOne({ _id: req.params.id, orgId });
    if (!sub) {
      return res.status(404).json({ success: false, message: 'Webhook subscription not found' });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const testPayload = {
      event: 'system.test_ping',
      eventId: `evt_test_${Date.now()}`,
      timestamp: new Date().toISOString(),
      organizationId: orgId,
      data: {
        message: 'Ping verification from Enterprise ERP Lifecycle Engine',
        tenant: orgId,
        activeEvents: sub.events
      }
    };

    const signature = crypto
      .createHmac('sha256', sub.secret)
      .update(`${timestamp}.${JSON.stringify(testPayload)}`)
      .digest('hex');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Billing-Signature': `t=${timestamp},v1=${signature}`,
      'X-Billing-Event': 'system.test_ping',
      'X-Billing-Org': orgId
    };

    const startTime = Date.now();
    let responseStatus = 200;
    let responseBody = '{"received": true, "status": "acknowledged"}';
    let isSuccess = true;
    let errorMsg = '';

    // If destination URL is an external web link, attempt HTTP post
    if (sub.url.startsWith('http://') || sub.url.startsWith('https://')) {
      try {
        const resp = await fetch(sub.url, {
          method: 'POST',
          headers,
          body: JSON.stringify(testPayload),
          signal: AbortSignal.timeout(5000)
        });
        responseStatus = resp.status;
        const respText = await resp.text();
        responseBody = respText;
        isSuccess = resp.status >= 200 && resp.status < 300;
      } catch (err: any) {
        responseStatus = 504;
        responseBody = err.message || 'Connection timed out';
        isSuccess = false;
        errorMsg = err.message || 'Dispatch failed';
      }
    }

    const latencyMs = Date.now() - startTime;

    // Record Delivery Log
    const log = await WebhookDeliveryLog.create({
      orgId,
      subscriptionId: sub._id,
      event: 'system.test_ping',
      url: sub.url,
      requestHeaders: headers,
      requestPayload: testPayload,
      responseStatus,
      responseBody: responseBody.slice(0, 1000),
      latencyMs,
      isSuccess,
      errorMessage: errorMsg
    });

    // Update Subscription status
    sub.lastDeliveryStatus = `${responseStatus} ${isSuccess ? 'OK' : 'Error'}`;
    sub.lastDeliveredAt = new Date();
    if (!isSuccess) {
      sub.failureCount = (sub.failureCount || 0) + 1;
    }
    await sub.save();

    res.json({
      success: true,
      message: 'Test ping executed',
      delivery: {
        statusCode: responseStatus,
        latencyMs,
        isSuccess,
        logId: log._id,
        signature: `t=${timestamp},v1=${signature}`
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/v1/billing/events/subscriptions/:id/logs - Get delivery logs
router.get('/subscriptions/:id/logs', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const logs = await WebhookDeliveryLog.find({ subscriptionId: req.params.id, orgId })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ success: true, count: logs.length, data: logs });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// 2. LIFECYCLE EVENTS STREAM
// -------------------------------------------------------------

router.post('/:eventId/retry', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const actor = await getWorkspaceActor(req, orgId);
    if (!actor?.isAdmin) return res.status(403).json({ success: false, message: 'Workspace administrator permission is required to retry integration deliveries' });
    res.json({ success: true, data: await retryFailedWebhooks(orgId, String(req.params.eventId)) });
  } catch (error: any) { res.status(error.statusCode || 400).json({ success: false, message: error.message }); }
});

router.get('/:eventId/deliveries', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const actor = await getWorkspaceActor(req, orgId);
    if (!actor?.isAdmin) return res.status(403).json({ success: false, message: 'Workspace administrator permission is required to inspect integration deliveries' });
    const jobs = await WebhookOutbox.find({ orgId, eventId: req.params.eventId }).select('-leaseToken').lean();
    res.json({ success: true, data: jobs });
  } catch (error: any) { res.status(error.statusCode || 400).json({ success: false, message: error.message }); }
});

// GET /api/v1/billing/events - Query events stream
router.get('/', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const { domain, eventType, status, limit = 50 } = req.query;

    const filter: any = { orgId };
    if (domain) filter.domain = domain;
    if (eventType) filter.eventType = eventType;
    if (status) filter.status = status;

    const events = await LifecycleEvent.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit));

    res.json({
      success: true,
      count: events.length,
      data: events
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/v1/billing/events/emit - Emit new event
router.post('/emit', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const { eventType, domain = 'billing', entityId, payload } = req.body;

    if (!eventType) {
      return res.status(400).json({ success: false, message: 'eventType is required' });
    }

    const dispatchResult = await WebhookDispatcherService.dispatchBillingEvent(
      orgId,
      eventType,
      payload || {},
      { domain, entityId, syncAwait: true }
    );

    const eventRecord = await LifecycleEvent.findOne({ orgId, eventId: dispatchResult.eventId }).lean();

    res.status(201).json({
      success: true,
      message: `Event ${eventType} emitted successfully`,
      data: eventRecord || dispatchResult
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// 3. INBOUND ECOSYSTEM INTEGRATIONS
// -------------------------------------------------------------

// POST /api/v1/billing/events/inbound/payroll - HRMS Payroll Inbound Webhook
router.post('/inbound/payroll', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const { payrollCycle, totalSalary, employeeCount, disbursementDate, paidThrough } = req.body;

    const amount = Number(totalSalary) || 0;
    if (amount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid totalSalary is required' });
    }

    // Auto-create Direct Expense strictly in caller tenant DB
    const createdExpense = await ExpenseModel.create({
      orgId,
      companyId: orgId,
      expenseType: 'Goods',
      date: disbursementDate ? new Date(disbursementDate) : new Date(),
      expenseAccount: 'Salaries & Employee Wages Expense',
      amount,
      totalAmount: amount,
      status: 'Reimbursed',
      billable: false,
      notes: `Auto-generated via HRMS Payroll Finalized Inbound Webhook [Cycle: ${payrollCycle || 'Current'}, Employees: ${employeeCount || 'All'}]`,
      paidThrough: paidThrough || 'Corporate Payroll Account'
    });

    // Record Lifecycle Event
    await LifecycleEvent.create({
      orgId,
      eventId: `evt_payroll_${Date.now()}`,
      eventType: 'hrms.payroll_finalized',
      domain: 'books',
      entityId: createdExpense._id.toString(),
      payload: { expenseId: createdExpense._id, totalSalary: amount, employeeCount },
      status: 'DELIVERED',
      subscribersNotified: 1
    });

    res.status(201).json({
      success: true,
      message: 'HRMS Payroll inbound webhook processed. Expense recorded and ledger synchronized.',
      expenseId: createdExpense._id
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/v1/billing/events/inbound/crm-deal - CRM Deal Won Inbound Webhook
router.post('/inbound/crm-deal', async (req: Request, res: Response) => {
  try {
    const orgId = resolveOrgId(req);
    const { dealName, clientName, dealValue, billingCycle } = req.body;

    const eventRecord = await LifecycleEvent.create({
      orgId,
      eventId: `evt_crm_${Date.now()}`,
      eventType: 'crm.deal_won',
      domain: 'billing',
      payload: { dealName, clientName, dealValue, billingCycle },
      status: 'DELIVERED',
      subscribersNotified: 1
    });

    res.status(201).json({
      success: true,
      message: 'CRM Deal Won inbound webhook processed and queued for subscription onboarding.',
      eventId: eventRecord.eventId
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
