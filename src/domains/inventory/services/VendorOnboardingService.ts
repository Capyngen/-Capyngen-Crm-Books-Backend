import mongoose from 'mongoose';
import Vendor from '../models/Vendor';
import VendorReview from '../models/VendorReview';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const transitions: Record<string, string[]> = {
  Draft: ['KYC Pending', 'UnderReview'], 'KYC Pending': ['Draft', 'UnderReview', 'Rejected'],
  UnderReview: ['KYC Pending', 'Approved', 'Rejected'], Approved: ['UnderReview'],
  Rejected: ['Draft', 'KYC Pending', 'UnderReview']
};
export const vendorNextStatuses = (current: string) => [...(transitions[current] || [])];
export class VendorOnboardingService {
  static async updateOnboardingStatus(orgId: string, vendorId: string, newStatus: string, reviewerId: string, notes = '') {
    if (!reviewerId || !Object.hasOwn(transitions, newStatus)) throw fail('Select a valid onboarding status and authenticated actor', 400);
    if (typeof notes !== 'string' || notes.length > 2000 || !notes.trim()) throw fail('Enter the reason for this onboarding decision', 400);
    return mongoose.connection.transaction(async session => {
      const vendor = await Vendor.findOneAndUpdate(scopedIdFilter(vendorId, orgId), { $inc: { masterRevision: 1 } }, { session, returnDocument: 'after' });
      if (!vendor || vendor.get('deletedAt')) throw fail('Vendor not found in this workspace', 404);
      const current = vendor.onboardingStatus || 'Draft';
      if (current === newStatus) return vendor;
      if (!transitions[current]?.includes(newStatus)) throw fail('Move the vendor from ' + current + ' through the required review state before ' + newStatus);
      vendor.onboardingStatus = newStatus;
      vendor.onboardingHistory = [...(vendor.onboardingHistory || []), { from: current, to: newStatus, actorId: reviewerId, notes: notes.trim(), date: new Date() }];
      // Approval is a master-data decision. It does not send a portal invitation.
      return vendor.save({ session });
    });
  }

  static async submitVendorRating(orgId: string, vendorId: string, input: Record<string, unknown>, actorId: string) {
    if (!actorId || typeof input.requestId !== 'string' || !/^[\w-]{1,100}$/.test(input.requestId)) throw fail('Provide an authenticated rating request ID', 400);
    const values: Record<string, number | string> = {};
    for (const field of ['deliveryScore', 'qualityScore', 'priceScore']) {
      const value = input[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 5) throw fail('Enter actual evaluation scores from 0 to 5', 400);
      values[field] = value;
    }
    for (const field of ['onTimeDeliveryRate', 'leadTimeDays']) {
      if (input[field] === undefined || input[field] === null || input[field] === '') continue;
      const value = input[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > (field === 'onTimeDeliveryRate' ? 100 : 3650)) throw fail('Enter a valid observed delivery metric', 400);
      values[field] = value;
    }
    const notes = input.notes === undefined ? '' : input.notes;
    if (typeof notes !== 'string' || notes.length > 2000) throw fail('Keep review notes within 2000 characters', 400);
    values.notes = notes.trim();
    return mongoose.connection.transaction(async session => {
      const vendor = await Vendor.findOneAndUpdate(scopedIdFilter(vendorId, orgId), { $inc: { masterRevision: 1 } }, { session, returnDocument: 'after' });
      if (!vendor || vendor.get('deletedAt')) throw fail('Vendor not found in this workspace', 404);
      const prior = await VendorReview.findOne({ orgId, vendorId, requestId: input.requestId }).session(session);
      if (prior) {
        if (Object.entries(values).some(([field, value]) => prior.get(field) !== value) ||
          ['onTimeDeliveryRate', 'leadTimeDays'].some(field => !Object.hasOwn(values, field) && prior.get(field) !== undefined)) throw fail('This rating request ID belongs to different evaluation details');
        return { review: prior, rating: vendor.rating };
      }
      const review = await new VendorReview({ orgId, vendorId, requestId: input.requestId, actorId, ...values }).save({ session });
      const [summary] = await VendorReview.aggregate([{ $match: { orgId, vendorId: new mongoose.Types.ObjectId(vendorId) } }, { $group: {
        _id: null, reviewCount: { $sum: 1 }, deliveryScore: { $avg: '$deliveryScore' }, qualityScore: { $avg: '$qualityScore' },
        priceScore: { $avg: '$priceScore' }, onTimeDeliveryRate: { $avg: '$onTimeDeliveryRate' }, leadTimeDays: { $avg: '$leadTimeDays' }
      } }]).session(session);
      if (!summary) throw fail('The saved evaluation summary could not be reconciled');
      if (vendor.ratingVersion !== 1 && vendor.rating) vendor.set('legacyRating', vendor.rating.toObject ? vendor.rating.toObject() : vendor.rating);
      vendor.ratingVersion = 1;
      vendor.rating = { score: Math.round((summary.deliveryScore + summary.qualityScore + summary.priceScore) / 3 * 100) / 100,
        reviewCount: summary.reviewCount, deliveryScore: summary.deliveryScore, qualityScore: summary.qualityScore, priceScore: summary.priceScore,
        ...(summary.onTimeDeliveryRate === null ? {} : { onTimeDeliveryRate: summary.onTimeDeliveryRate }),
        ...(summary.leadTimeDays === null ? {} : { leadTimeDays: summary.leadTimeDays }) };
      await vendor.save({ session });
      return { review, rating: vendor.rating };
    });
  }
}
