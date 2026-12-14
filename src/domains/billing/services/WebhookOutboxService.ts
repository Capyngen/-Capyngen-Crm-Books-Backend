import { createHash, randomUUID } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import { LifecycleEvent, WebhookSubscription } from '../../../core/models/WebhookSubscription';
import Customer from '../models/Customer';
import { lockAccountingState } from '../../books/services/accountingState';

const schema = new mongoose.Schema({
  orgId: { type: String, required: true }, eventId: { type: String, required: true },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  state: { type: String, enum: ['Pending', 'Processing', 'Delivered', 'Skipped', 'Failed'], default: 'Pending' },
  attempts: { type: Number, default: 0 }, dueAt: { type: Date, default: Date.now }, leaseUntil: Date, leaseToken: String,
  lastError: String, deliveredAt: Date
}, { timestamps: true });
schema.index({ orgId: 1, eventId: 1, subscriptionId: 1 }, { unique: true });
schema.index({ state: 1, dueAt: 1, leaseUntil: 1 });
export const WebhookOutbox = mongoose.models.WebhookOutbox || mongoose.model('WebhookOutbox', schema);

type Options = { domain?: 'billing' | 'books' | 'inventory'; entityId?: string; eventKey?: string; session?: ClientSession };

/** Enqueue with the source session to commit business state and its integration event together. */
export async function enqueueBillingWebhook(orgId: string, eventType: string, raw: Record<string, any>, options: Options = {}) {
  if (!orgId || !eventType) throw new Error('Organization and event type are required for webhook delivery');
  const eventId = options.eventKey ? 'evt_' + createHash('sha256').update(orgId + ':' + eventType + ':' + options.eventKey).digest('hex') : 'evt_' + randomUUID();
  const requestHash = createHash('sha256').update(JSON.stringify([raw, options.domain || 'billing', options.entityId || ''])).digest('hex');
  const enqueue = async (session: ClientSession) => {
    await lockAccountingState(orgId, session);
    const prior = await LifecycleEvent.findOne({ orgId, eventId }).session(session);
    if (prior) {
      if (prior.get('outboxRequestHash') !== requestHash) throw new Error('This event key already recorded a different integration event');
      return { eventId, subscribersNotified: prior.subscribersNotified };
    }
    const data = { ...raw };
    if (!data.crmClientId && mongoose.isValidObjectId(data.customerId)) {
      const customer = await Customer.findOne({ _id: data.customerId, $or: [{ orgId }, { companyId: orgId }] }).select('crmClientId').session(session).lean();
      if (customer?.crmClientId) data.crmClientId = customer.crmClientId;
    }
    const subscribers = await WebhookSubscription.find({ orgId, isActive: true, events: { $in: [eventType, '*'] } }).select('_id').session(session).lean();
    await new LifecycleEvent({ orgId, eventId, eventType, domain: options.domain || 'billing', entityId: options.entityId,
      payload: { id: eventId, data }, outboxRequestHash: requestHash, status: subscribers.length ? 'PENDING' : 'DELIVERED', subscribersNotified: subscribers.length }).save({ session });
    if (subscribers.length) await WebhookOutbox.insertMany(subscribers.map(subscription => ({ orgId, eventId, subscriptionId: subscription._id, state: 'Pending', dueAt: new Date() })), { session });
    return { eventId, subscribersNotified: subscribers.length };
  };
  return options.session ? enqueue(options.session) : mongoose.connection.transaction(enqueue);
}

export type WebhookDelivery = (subscription: any, orgId: string, eventType: string, eventId: string, data: any) => Promise<boolean>;
export async function processWebhookOutbox(deliver: WebhookDelivery, now = new Date(), eventId?: string) {
  const token = randomUUID();
  const job = await WebhookOutbox.findOneAndUpdate({ ...(eventId ? { eventId } : {}), $or: [
    { state: 'Pending', dueAt: { $lte: now } }, { state: 'Processing', leaseUntil: { $lte: now } }
  ] }, { $set: { state: 'Processing', leaseToken: token, leaseUntil: new Date(+now + 120_000) }, $inc: { attempts: 1 } },
  { sort: { dueAt: 1, _id: 1 }, returnDocument: 'after' });
  if (!job) return false;
  const scope = { _id: job._id, orgId: job.orgId, leaseToken: token, state: 'Processing' };
  try {
    const event = await LifecycleEvent.findOne({ orgId: job.orgId, eventId: job.eventId }).lean();
    if (!event) throw new Error('The source lifecycle event is unavailable');
    const subscription = await WebhookSubscription.findOne({ _id: job.subscriptionId, orgId: job.orgId, isActive: true });
    const succeeded = !subscription || await deliver(subscription, job.orgId, event.eventType, job.eventId, event.payload.data);
    if (!succeeded) throw new Error('Subscriber did not acknowledge webhook delivery');
    await WebhookOutbox.updateOne(scope, { $set: { state: subscription ? 'Delivered' : 'Skipped', deliveredAt: new Date(), lastError: '' }, $unset: { leaseToken: '', leaseUntil: '' } });
  } catch (error) {
    const exhausted = job.attempts >= 10;
    await WebhookOutbox.updateOne(scope, { $set: { state: exhausted ? 'Failed' : 'Pending',
      dueAt: new Date(+now + Math.min(3_600_000, 5000 * 2 ** Math.min(job.attempts, 10))),
      lastError: (error instanceof Error ? error.message : 'Webhook delivery failed').slice(0, 500) }, $unset: { leaseToken: '', leaseUntil: '' } });
  }
  // Serialize completion updates so a slower worker cannot overwrite a newer aggregate status.
  await mongoose.connection.transaction(async session => {
    const event = await LifecycleEvent.findOneAndUpdate({ orgId: job.orgId, eventId: job.eventId }, { $inc: { deliveryRevision: 1 } }, { session });
    if (!event) return;
    const remaining = await WebhookOutbox.find({ orgId: job.orgId, eventId: job.eventId }).select('state').session(session).lean();
    const status = remaining.some(row => row.state === 'Failed') ? 'FAILED' :
      remaining.every(row => ['Delivered', 'Skipped'].includes(row.state)) ? 'DELIVERED' : 'PENDING';
    await LifecycleEvent.updateOne({ _id: event._id }, { $set: { status } }, { session });
  });
  return true;
}

export async function retryFailedWebhooks(orgId: string, eventId: string) {
  return mongoose.connection.transaction(async session => {
    const event = await LifecycleEvent.findOneAndUpdate({ orgId, eventId }, { $inc: { deliveryRevision: 1 } }, { session });
    if (!event) throw Object.assign(new Error('Integration event not found'), { statusCode: 404 });
    const result = await WebhookOutbox.updateMany({ orgId, eventId, state: 'Failed' }, {
      $set: { state: 'Pending', dueAt: new Date(), attempts: 0, lastError: '' }, $unset: { leaseUntil: '', leaseToken: '' }
    }, { session });
    if (result.modifiedCount) await LifecycleEvent.updateOne({ _id: event._id }, { $set: { status: 'PENDING' } }, { session });
    return { retriedSubscribers: result.modifiedCount };
  });
}

export function startWebhookOutboxWorker() {
  let running = false;
  const timer = setInterval(async () => {
    if (running || mongoose.connection.readyState !== 1) return;
    running = true;
    try {
      const { WebhookDispatcherService } = await import('./WebhookDispatcherService');
      for (let count = 0; count < 20; count++) {
        if (!await processWebhookOutbox(WebhookDispatcherService.deliverWithRetries.bind(WebhookDispatcherService))) break;
      }
    } catch (error) { console.warn('Webhook outbox scan failed', error instanceof Error ? error.message : 'Delivery failed'); }
    finally { running = false; }
  }, 5000);
  timer.unref();
  return () => clearInterval(timer);
}
