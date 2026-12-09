import crypto from 'crypto';
import mongoose from 'mongoose';
import { WebhookSubscription, WebhookDeliveryLog, LifecycleEvent } from '../../../core/models/WebhookSubscription';
import Customer from '../models/Customer';

export interface OutboundBillingEventData {
  crmClientId?: string;
  crmDealId?: string;
  customerId?: string;
  invoiceNumber?: string;
  quoteNumber?: string;
  number?: string;
  total?: number;
  amount?: number;
  currency?: string;
  status?: string;
  [key: string]: any;
}

const RETRY_DELAYS_MS = [0, 2000, 5000];

export class WebhookDispatcherService {
  /**
   * Dispatch a signed outbound ERP -> CRM / external webhook event to all matching
   * active WebhookSubscription endpoints for the tenant. Re-signs every retry attempt.
   */
  static async dispatchBillingEvent(
    orgId: string,
    eventType: string,
    rawData: OutboundBillingEventData,
    options?: { domain?: 'billing' | 'books' | 'inventory'; entityId?: string; syncAwait?: boolean }
  ): Promise<{ eventId: string; subscribersNotified: number }> {
    const eventId = `evt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    if (!orgId) {
      return { eventId, subscribersNotified: 0 };
    }

    // Resolve crmClientId from linked Customer if not already populated
    const data: OutboundBillingEventData = { ...rawData };
    if (!data.crmClientId && data.customerId && mongoose.Types.ObjectId.isValid(String(data.customerId))) {
      try {
        const cust: any = await Customer.findOne({
          _id: new mongoose.Types.ObjectId(String(data.customerId)),
          $or: [{ orgId }, { companyId: orgId }]
        }).select('crmClientId').lean();
        if (cust?.crmClientId) {
          data.crmClientId = cust.crmClientId;
        }
      } catch {}
    }

    const matchingSubs = await WebhookSubscription.find({
      orgId: String(orgId),
      isActive: true,
      events: { $in: [eventType, '*'] }
    });

    const eventRecord = await LifecycleEvent.create({
      orgId: String(orgId),
      eventId,
      eventType,
      domain: options?.domain || 'billing',
      entityId: options?.entityId || String(data.customerId || ''),
      payload: { id: eventId, data },
      status: matchingSubs.length > 0 ? 'PENDING' : 'DELIVERED',
      subscribersNotified: matchingSubs.length
    });

    if (matchingSubs.length === 0) {
      return { eventId, subscribersNotified: 0 };
    }

    const runDeliveries = async () => {
      let anySuccess = false;
      for (const sub of matchingSubs) {
        const ok = await this.deliverWithRetries(sub, String(orgId), eventType, eventId, data);
        if (ok) anySuccess = true;
      }
      try {
        eventRecord.status = anySuccess ? 'DELIVERED' : 'FAILED';
        await eventRecord.save();
      } catch {}
    };

    if (options?.syncAwait) {
      await runDeliveries();
    } else {
      // Non-blocking background dispatch so invoice/quote API calls never stall
      setImmediate(() => {
        runDeliveries().catch((err) => console.error('[WebhookDispatcher]', err?.message || err));
      });
    }

    return { eventId, subscribersNotified: matchingSubs.length };
  }

  private static async deliverWithRetries(
    sub: any,
    orgId: string,
    eventType: string,
    eventId: string,
    data: OutboundBillingEventData
  ): Promise<boolean> {
    const payload = { id: eventId, data };
    const rawBody = JSON.stringify(payload);

    for (let attempt = 0; attempt < RETRY_DELAYS_MS.length; attempt++) {
      if (RETRY_DELAYS_MS[attempt] > 0) {
        await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
      }

      // Sign fresh on every attempt so `t` is always within 5 minutes
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = crypto
        .createHmac('sha256', sub.secret)
        .update(`${timestamp}.${rawBody}`)
        .digest('hex');

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Billing-Event': eventType,
        'X-Billing-Org': orgId,
        'X-Billing-Signature': `t=${timestamp},v1=${signature}`
      };

      const start = Date.now();
      let responseStatus = 0;
      let responseBody = '';
      let isSuccess = false;
      let errorMsg = '';

      try {
        const resp = await fetch(sub.url, {
          method: 'POST',
          headers,
          body: rawBody,
          signal: AbortSignal.timeout(8000)
        });
        responseStatus = resp.status;
        responseBody = await resp.text().catch(() => '');
        isSuccess = resp.status >= 200 && resp.status < 300;
      } catch (err: any) {
        responseStatus = 504;
        errorMsg = err?.message || 'Webhook delivery error';
        responseBody = errorMsg;
      }

      const latencyMs = Date.now() - start;

      try {
        await WebhookDeliveryLog.create({
          orgId,
          subscriptionId: sub._id,
          event: eventType,
          url: sub.url,
          requestHeaders: headers,
          requestPayload: payload,
          responseStatus,
          responseBody: responseBody.slice(0, 1000),
          latencyMs,
          isSuccess,
          errorMessage: errorMsg
        });

        sub.lastDeliveryStatus = `${responseStatus} ${isSuccess ? 'OK' : 'Error'}`;
        sub.lastDeliveredAt = new Date();
        if (!isSuccess) {
          sub.failureCount = (sub.failureCount || 0) + 1;
        }
        await sub.save();
      } catch {}

      if (isSuccess) return true;
      // Do not retry permanent 4xx errors other than 408 / 429
      if (responseStatus >= 400 && responseStatus < 500 && responseStatus !== 408 && responseStatus !== 429) {
        return false;
      }
    }

    return false;
  }
}
