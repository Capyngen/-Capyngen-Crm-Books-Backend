import crypto from 'crypto';
import type { ClientSession } from 'mongoose';
import { enqueueBillingWebhook, processWebhookOutbox } from './WebhookOutboxService';
import { WebhookDeliveryLog } from '../../../core/models/WebhookSubscription';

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
    options?: { domain?: 'billing' | 'books' | 'inventory'; entityId?: string; syncAwait?: boolean; eventKey?: string; session?: ClientSession }
  ): Promise<{ eventId: string; subscribersNotified: number }> {
    const queued = await enqueueBillingWebhook(orgId, eventType, rawData, options);
    if (options?.syncAwait && !options.session) {
      for (let count = 0; count < queued.subscribersNotified; count++) {
        if (!await processWebhookOutbox(this.deliverWithRetries.bind(this), new Date(), queued.eventId)) break;
      }
    }
    return queued;
  }

  static async deliverWithRetries(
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
