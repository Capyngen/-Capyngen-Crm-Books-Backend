import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { LifecycleEvent, WebhookSubscription } from '../core/models/WebhookSubscription';
import { enqueueBillingWebhook, processWebhookOutbox, WebhookOutbox, retryFailedWebhooks } from '../domains/billing/services/WebhookOutboxService';

const uri = process.env.ERP_TEST_MONGO_URI;
test('webhook outbox survives rollback, retries failed subscribers and recovers expired leases', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_webhook_outbox_' + orgId });
  try {
    await Promise.all([WebhookOutbox.init(), LifecycleEvent.init()]);
    const subscribers = await WebhookSubscription.create([
      { orgId, url: 'https://example.invalid/qa-one', events: ['invoice.paid'], secret: 'qa-test-only-key-1' },
      { orgId, url: 'https://example.invalid/qa-two', events: ['invoice.paid'], secret: 'qa-test-only-key-2' },
      { orgId: 'another-company', url: 'https://example.invalid/qa-other', events: ['*'], secret: 'qa-test-only-key-3' }
    ]);
    await assert.rejects(mongoose.connection.transaction(async session => {
      await enqueueBillingWebhook(orgId, 'invoice.paid', { amount: 100 }, { eventKey: 'qa-rollback', session });
      throw new Error('QA source rollback');
    }), /source rollback/);
    assert.equal(await LifecycleEvent.countDocuments({ orgId }), 0);
    assert.equal(await WebhookOutbox.countDocuments({ orgId }), 0);
    const queued = await enqueueBillingWebhook(orgId, 'invoice.paid', { amount: 100 }, { eventKey: 'qa-invoice-paid' });
    const replay = await enqueueBillingWebhook(orgId, 'invoice.paid', { amount: 100 }, { eventKey: 'qa-invoice-paid' });
    assert.equal(replay.eventId, queued.eventId);
    await assert.rejects(enqueueBillingWebhook(orgId, 'invoice.paid', { amount: 200 }, { eventKey: 'qa-invoice-paid' }), /different integration event/);
    assert.equal(await WebhookOutbox.countDocuments({ orgId }), 2);
    const calls = new Map<string, number>();
    const deliver = async (subscription: any, company: string, eventType: string, eventId: string, payload: any) => {
      assert.equal(company, orgId); assert.equal(eventType, 'invoice.paid'); assert.equal(eventId, queued.eventId); assert.equal(payload.amount, 100);
      const key = String(subscription._id), count = (calls.get(key) || 0) + 1;
      calls.set(key, count);
      return key !== String(subscribers[1]._id) || count > 1;
    };
    await Promise.all([processWebhookOutbox(deliver), processWebhookOutbox(deliver)]);
    assert.equal((await LifecycleEvent.findOne({ orgId, eventId: queued.eventId }))?.status, 'PENDING');
    assert.equal(await WebhookOutbox.countDocuments({ orgId, state: 'Delivered' }), 1);
    await processWebhookOutbox(deliver, new Date(Date.now() + 60_000));
    assert.equal((await LifecycleEvent.findOne({ orgId, eventId: queued.eventId }))?.status, 'DELIVERED');
    assert.equal(calls.get(String(subscribers[0]._id)), 1);
    assert.equal(calls.get(String(subscribers[1]._id)), 2);
    const recovered = await enqueueBillingWebhook(orgId, 'invoice.paid', { amount: 200 }, { eventKey: 'qa-lease-recovery' });
    await WebhookOutbox.updateMany({ orgId, eventId: recovered.eventId }, { $set: { state: 'Processing', leaseToken: 'expired-worker', leaseUntil: new Date(Date.now() - 1000) } });
    await Promise.all([processWebhookOutbox(async () => true), processWebhookOutbox(async () => true)]);
    assert.equal((await LifecycleEvent.findOne({ orgId, eventId: recovered.eventId }))?.status, 'DELIVERED');
    const exhausted = await enqueueBillingWebhook(orgId, 'invoice.paid', {}, { eventKey: 'qa-exhausted' });
    await WebhookOutbox.updateMany({ orgId, eventId: exhausted.eventId }, { $set: { attempts: 9 } });
    await processWebhookOutbox(async () => false);
    assert.equal((await LifecycleEvent.findOne({ orgId, eventId: exhausted.eventId }))?.status, 'FAILED');
    await assert.rejects(retryFailedWebhooks('another-company', exhausted.eventId), /not found/);
    assert.equal((await retryFailedWebhooks(orgId, exhausted.eventId)).retriedSubscribers, 1);
    assert.equal((await LifecycleEvent.findOne({ orgId, eventId: exhausted.eventId }))?.status, 'PENDING');
  } finally { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
});
