import mongoose from 'mongoose';
import RecurringInvoice from '../models/RecurringInvoice';
import { getEntitlementsByProduct } from '../../../core/middlewares/entitlements';
import { generateDueSubscriptionInvoice } from './SubscriptionRenewalService';

export function startSubscriptionRenewalWorker() {
  let running = false;
  const timer = setInterval(async () => {
    if (running || mongoose.connection.readyState !== 1) return;
    running = true;
    try {
      const now = new Date();
      const profiles = await RecurringInvoice.find({ status: 'Active', startsOn: { $lte: now }, $and: [
        { $or: [{ nextRunAt: { $lte: now } }, { nextRunAt: { $exists: false } }] },
        { $or: [{ renewalRetryAfter: { $lte: now } }, { renewalRetryAfter: { $exists: false } }] }
      ] })
        .sort({ nextRunAt: 1, _id: 1 }).limit(100).select('orgId companyId source').lean();
      for (const profile of profiles) {
        const orgId = String(profile.orgId || profile.companyId || '');
        if (!orgId) continue;
        try {
          await generateDueSubscriptionInvoice(orgId, String(profile._id), 'subscription-renewal-worker', async () => {
            const company = await mongoose.connection.collection<any>('companyprofiles').findOne({
              _id: mongoose.isValidObjectId(orgId) ? new mongoose.Types.ObjectId(orgId) : orgId
            });
            if (!company?.subdomain) throw new Error('Workspace subdomain is required for subscription execution.');
            const product = profile.source === 'books' ? 'accounts' : 'billing';
            const entitlement = await getEntitlementsByProduct(company.subdomain, product, false);
            if (entitlement.status !== 200 || !entitlement.data?.entitled || entitlement.data.subscription?.locked ||
                String(entitlement.data.company?.id) !== orgId) throw new Error('Product entitlement is unavailable for renewal.');
          }, now);
        } catch (error) {
          await RecurringInvoice.updateOne({ _id: profile._id, status: 'Active' }, {
            $set: { renewalRetryAfter: new Date(+now + 300_000) }
          });
          console.warn('Subscription renewal deferred', String(profile._id), error instanceof Error ? error.message : 'Execution failed');
        }
      }
    } catch (error) {
      console.warn('Subscription renewal scan failed', error instanceof Error ? error.message : 'Scan failed');
    } finally { running = false; }
  }, 60_000);
  timer.unref();
  return () => clearInterval(timer);
}
