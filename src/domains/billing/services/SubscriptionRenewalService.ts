import mongoose from 'mongoose';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import RecurringInvoice from '../models/RecurringInvoice';
import Invoice from '../models/Invoice';
import Customer from '../models/Customer';
import { generatedSourceTax } from '../../books/services/GeneratedSourceTax';

export function billingPeriodDate(start: Date, frequency: string, cycle: number) {
  const match = /^(\d+)\s*(day|week|month|year)s?$/i.exec(frequency.trim());
  if (!match || !Number.isSafeInteger(cycle) || cycle < 0 || !Number.isFinite(+start)) {
    throw Object.assign(new Error('Choose a supported billing frequency and valid start date.'), { statusCode: 400 });
  }
  const count = Number(match[1]);
  const offset = count * cycle;
  if (!Number.isSafeInteger(offset) || count < 1 || count > 120) throw new Error('Billing interval is outside the supported range.');
  const result = new Date(start);
  const unit = match[2].toLowerCase();
  if (unit === 'day' || unit === 'week') result.setUTCDate(result.getUTCDate() + offset * (unit === 'week' ? 7 : 1));
  else {
    result.setUTCDate(1);
    result.setUTCMonth(result.getUTCMonth() + offset * (unit === 'year' ? 12 : 1));
    const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
    result.setUTCDate(Math.min(start.getUTCDate(), lastDay));
  }
  if (!Number.isFinite(+result)) throw new Error('Billing date is outside the supported range.');
  return result;
}

export async function generateDueSubscriptionInvoice(orgId: string, id: string, actor: string,
  authorize: () => Promise<void>, now = new Date()) {
  return mongoose.connection.transaction(async session => {
    const profile = await RecurringInvoice.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!profile) throw Object.assign(new Error('Subscription not found.'), { statusCode: 404 });
    if (profile.status !== 'Active') throw Object.assign(new Error('Activate the subscription before generating a renewal.'), { statusCode: 409 });
    await authorize();
    const cycle = profile.billingCycle || 0;
    const start = billingPeriodDate(profile.startsOn, profile.repeatEvery, cycle);
    const end = billingPeriodDate(profile.startsOn, profile.repeatEvery, cycle + 1);
    if (!profile.neverExpires && profile.endsOn && start > profile.endsOn) {
      profile.status = 'Stopped';
      await profile.save({ session });
      return { invoice: null, nextRunAt: start };
    }
    if (start > now) {
      return { invoice: null, nextRunAt: start };
    }
    if (!await Customer.exists({ ...scopedIdFilter(String(profile.customer), orgId), isActive: { $ne: false } }).session(session)) {
      throw new Error('The subscription customer is unavailable in this workspace.');
    }
    const prior = await Invoice.findOne({ orgId, recurringProfileId: profile._id, billingPeriodStart: start }).session(session);
    let invoice = prior;
    if (!invoice) {
      const cents = (value: number) => Math.round(value * 100);
      const subtotal = profile.items.reduce((sum: number, line: { amount: number }) => sum + cents(line.amount), 0);
      const total = subtotal - cents(profile.discount || 0) + cents(profile.taxTotal || 0) + cents(profile.adjustment || 0) +
        (profile.taxWithheldType === 'TCS' ? cents(profile.taxWithheldAmount || 0) : profile.taxWithheldType === 'TDS' ? -cents(profile.taxWithheldAmount || 0) : 0);
      if (!profile.items.length || !Number.isSafeInteger(total) || total < 0 || subtotal !== cents(profile.subTotal) || total !== cents(profile.total)) {
        throw new Error('Reconcile subscription item amounts and totals before renewal.');
      }
      const invoiceId = new mongoose.Types.ObjectId();
      invoice = await new Invoice(await generatedSourceTax(orgId, 'Invoice', { _id: invoiceId, orgId, companyId: orgId,
        currency: profile.currency,
        source: profile.source, recurringProfileId: profile._id,
        billingPeriodStart: start, billingPeriodEnd: end, customer: profile.customer,
        invoiceNumber: 'INV-REC-' + String(invoiceId).slice(-12).toUpperCase(), invoiceDate: start,
        paymentTerms: profile.paymentTerms, items: profile.items, subTotal: profile.subTotal,
        discount: profile.discount, discountType: profile.discountType, discountValue: profile.discountValue,
        taxTotal: profile.taxTotal, taxWithheldType: profile.taxWithheldType, taxWithheldAmount: profile.taxWithheldAmount,
        adjustment: profile.adjustment, total: profile.total, balanceDue: profile.total, notes: profile.notes,
        terms: profile.terms, status: 'Draft', approvalStatus: 'Draft', postingStatus: 'Draft', createdBy: actor
      }, profile.sourceTaxInput, session)).save({ session });
    }
    profile.billingCycle = cycle + 1;
    profile.nextRunAt = end;
    profile.set('renewalRetryAfter', undefined);
    await profile.save({ session });
    return { invoice, nextRunAt: end };
  });
}
