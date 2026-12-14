import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { billingPeriodDate, generateDueSubscriptionInvoice } from '../domains/billing/services/SubscriptionRenewalService';
import RecurringInvoice from '../domains/billing/models/RecurringInvoice';
import Invoice from '../domains/billing/models/Invoice';
import Customer from '../domains/billing/models/Customer';

test('billing dates retain the original monthly anchor across short months', () => {
  const start = new Date('2028-01-31T06:00:00Z');
  assert.equal(billingPeriodDate(start, '1 month', 1).toISOString(), '2028-02-29T06:00:00.000Z');
  assert.equal(billingPeriodDate(start, '1 month', 2).toISOString(), '2028-03-31T06:00:00.000Z');
  assert.equal(billingPeriodDate(new Date('2028-02-29Z'), '1 year', 1).toISOString(), '2029-02-28T00:00:00.000Z');
  assert.throws(() => billingPeriodDate(start, '0 months', 1), /interval/);
});

const uri = process.env.ERP_TEST_MONGO_URI;
test('renewals respect tenant, active product and status while producing one draft per period', { skip: !uri }, async () => {
  assert.match(uri!, /^mongodb:\/\/(127\.0\.0\.1|localhost):[0-9]+\//);
  const orgId = String(new mongoose.Types.ObjectId());
  await mongoose.connect(uri!, { dbName: 'erp_test_renewals_' + orgId });
  try {
    await Promise.all([RecurringInvoice.init(), Invoice.init(), Customer.init()]);
    const customer = await Customer.create({ orgId, companyId: orgId, name: 'QA renewals', type: 'individual' });
    const profile = await RecurringInvoice.create({ orgId, companyId: orgId, customer: customer._id,
      profileName: 'Monthly QA', status: 'Active', startsOn: new Date('2028-01-31Z'), repeatEvery: '1 month',
      neverExpires: true, items: [{ description: 'Monthly service', quantity: 1, rate: 100, amount: 100 }], subTotal: 100, total: 100 });
    const run = (authorize = async () => {}) => generateDueSubscriptionInvoice(orgId, String(profile._id), 'qa', authorize, new Date('2028-02-01Z'));
    await assert.rejects(run(async () => { throw new Error('Billing removed'); }), /Billing removed/);
    assert.equal(await Invoice.countDocuments({ orgId }), 0);
    await assert.rejects(generateDueSubscriptionInvoice(String(new mongoose.Types.ObjectId()), String(profile._id), 'qa', async () => {}), /not found/);
    const result = await Promise.all([run(), run()]);
    assert.equal(result.filter(entry => entry.invoice).length, 1);
    assert.equal(await Invoice.countDocuments({ orgId }), 1);
    assert.equal((await Invoice.findOne({ orgId }))?.status, 'Draft');
    assert.equal((await RecurringInvoice.findById(profile._id))?.billingCycle, 1);
    await RecurringInvoice.updateOne({ _id: profile._id }, { $set: { status: 'Stopped' } });
    await assert.rejects(run(), /Activate the subscription/);
    await RecurringInvoice.updateOne({ _id: profile._id }, { $set: { status: 'Active' } });
    await generateDueSubscriptionInvoice(orgId, String(profile._id), 'qa', async () => {}, new Date('2028-03-01Z'));
    assert.equal(await Invoice.countDocuments({ orgId }), 2);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
