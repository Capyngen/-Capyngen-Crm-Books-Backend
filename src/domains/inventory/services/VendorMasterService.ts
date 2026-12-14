import type { Request } from 'express';
import mongoose from 'mongoose';
import Vendor, { type IVendor } from '../models/Vendor';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId, scopedIdFilter, buildTenantFilter } from '../../../core/utils/tenantFilter';
import { CurrencyService } from '../../books/services/currencyService';

export async function lockPurchasingVendor(orgId: string, id: string, session: mongoose.ClientSession, requireApproval: boolean) {
  const vendor = await Vendor.findOneAndUpdate(scopedIdFilter(id, orgId), { $inc: { masterRevision: 1 } }, { session, returnDocument: 'after' });
  if (!vendor || vendor.get('deletedAt') || vendor.status !== 'Active') throw Object.assign(new Error('Select an active vendor in this workspace'), { statusCode: 409 });
  if (requireApproval && vendor.onboardingStatus !== 'Approved') throw Object.assign(new Error('Complete vendor review and approval before issuing or submitting a purchase order'), { statusCode: 409 });
  return vendor;
}

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const editable = ['vendorType', 'salutation', 'firstName', 'lastName', 'companyName', 'displayName', 'email', 'phone', 'mobile',
  'billingAddress', 'shippingAddress', 'contactPersons', 'pan', 'gstin', 'taxTreatment', 'msmeNumber', 'creditLimit',
  'leadTimeDays', 'paymentTerms', 'msmeRegistered', 'tds', 'bankDetails', 'customFields', 'remarks', 'notes', 'status'];

export async function vendorAccess(req: Request, action: string) {
  const orgId = resolveStrictOrgId(req);
  const actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  const product = /\/api\/v1\/(books|billing|inventory)\b/.exec(req.baseUrl)?.[1] || 'books';
  if (!orgId || !actor) throw fail('Authenticated workspace is required', 401);
  const can = (key: string) => Boolean(actor.isAdmin || actor.permissions[product]?.purchases?.vendors?.[key]);
  const related = {
    bills: Boolean(actor.isAdmin || actor.permissions[product]?.purchases?.bills?.view),
    purchaseOrders: Boolean(actor.isAdmin || actor.permissions[product]?.purchases?.purchase_orders?.view),
    paymentsMade: Boolean(actor.isAdmin || actor.permissions[product]?.purchases?.payments_made?.view),
    vendorCredits: Boolean(actor.isAdmin || actor.permissions[product]?.purchases?.vendor_credits?.view)
  };
  const statement = can('view') && related.bills && related.paymentsMade && related.vendorCredits;
  if (!(action === 'configure' ? ['view', 'create', 'edit'].some(can) : action === 'statement' ? statement : can(action))) throw fail('Vendor ' + action + ' permission is required', 403);
  return { orgId, actor, related, capabilities: { view: can('view'), create: can('create'), edit: can('edit'), approve: can('approve'), delete: can('delete'), statement } };
}

export async function saveVendorMaster(orgId: string, id: string | undefined, input: Record<string, unknown>, actorId: string, source: string) {
  if (!actorId) throw fail('An authenticated vendor editor is required', 401);
  return mongoose.connection.transaction(async session => {
    let vendor = id ? await Vendor.findOneAndUpdate(scopedIdFilter(id, orgId), { $inc: { masterRevision: 1 } }, { session, returnDocument: 'after' }) : null;
    if (id && (!vendor || vendor.get('deletedAt'))) throw fail('Vendor not found in this workspace', 404);
    for (const field of ['orgId', 'companyId']) if (input[field] !== undefined && String(input[field]) !== orgId) throw fail('Vendor workspace cannot be changed');
    for (const field of ['onboardingStatus', 'rating', 'ratingVersion', 'portalAccess', 'portalAccessStatus', 'openingBalance', 'currency', 'accountsPayable']) {
      if (input[field] === undefined) continue;
      const current = vendor?.get(field);
      if (vendor && JSON.stringify(input[field]) === JSON.stringify(current)) continue;
      if (!vendor && ((field === 'onboardingStatus' && input[field] === 'Draft') ||
        (field === 'portalAccess' && input[field] === false) || (field === 'portalAccessStatus' && input[field] === 'Not Invited') ||
        (field === 'openingBalance' && Number(input[field]) === 0) || (field === 'currency') || (field === 'accountsPayable' && !input[field]))) continue;
      throw fail('Use the dedicated accounting, onboarding, review or portal workflow to change ' + field);
    }
    if (!vendor) {
      const base = await CurrencyService.getBaseCurrency(orgId);
      const currency = String(input.currency || base).trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) throw fail('Select a valid vendor currency', 400);
      vendor = new Vendor({ orgId, companyId: orgId, currency, createdBy: actorId, source,
        openingBalance: 0, onboardingStatus: 'Draft', portalAccess: false, portalAccessStatus: 'Not Invited', ratingVersion: 1,
        rating: { score: 0, reviewCount: 0 } });
    }
    vendor.set(Object.fromEntries(editable.filter(field => Object.hasOwn(input, field)).map(field => [field, input[field]])));
    vendor.displayName = String(vendor.displayName || '').trim();
    if (!vendor.displayName || vendor.displayName.length > 200) throw fail('Enter a vendor display name of at most 200 characters', 400);
    if (vendor.email) {
      vendor.email = vendor.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vendor.email)) throw fail('Enter a valid vendor email', 400);
    }
    if (!Array.isArray(vendor.contactPersons) || vendor.contactPersons.length > 50 || !Array.isArray(vendor.customFields) || vendor.customFields.length > 50) throw fail('Keep contact persons and custom fields within 50 entries each', 400);
    for (const contact of vendor.contactPersons) {
      if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) throw fail('Enter a valid contact-person email', 400);
    }
    const labels: string[] = vendor.customFields.map((field: { label: string; value: string }) => String(field.label || '').trim().toLowerCase());
    if (labels.some(label => !label) || new Set(labels).size !== labels.length) throw fail('Give each custom field a distinct non-empty label', 400);
    for (const field of ['remarks', 'notes']) if (String(vendor.get(field) || '').length > 5000) throw fail('Keep vendor notes within 5000 characters', 400);
    for (const field of ['creditLimit', 'leadTimeDays']) {
      const value = vendor.get(field);
      if (value !== undefined && (!Number.isFinite(value) || value < 0)) throw fail('Enter a non-negative ' + field, 400);
    }
    vendor.set('isActive', vendor.status === 'Active');
    return vendor.save({ session });
  });
}

export async function archiveVendorMaster(orgId: string, id: string, actorId: string) {
  await archiveVendorBatch(orgId, [id], actorId);
  return Vendor.findOne(scopedIdFilter(id, orgId));
}

export async function archiveVendorBatch(orgId: string, ids: unknown, actorId: string) {
  if (!actorId || !Array.isArray(ids) || ids.length < 1 || ids.length > 100 ||
    ids.some(id => typeof id !== 'string' || !mongoose.isValidObjectId(id)) || new Set(ids).size !== ids.length) throw fail('Select between 1 and 100 distinct vendor records', 400);
  return mongoose.connection.transaction(async session => {
    const scope = buildTenantFilter(orgId);
    const records = await Vendor.find({ ...scope, _id: { $in: ids } }).session(session);
    if (records.length !== ids.length) throw fail('Every selected vendor must belong to this workspace', 404);
    const activeIds = records.filter((record: IVendor) => !record.get('deletedAt')).map((record: IVendor) => record._id);
    if (activeIds.length) await Vendor.updateMany({ ...scope, _id: { $in: activeIds } }, {
      $set: { status: 'Inactive', isActive: false, deletedAt: new Date(), archivedBy: actorId }, $inc: { masterRevision: 1 }
    }, { session });
    return { archivedCount: activeIds.length, alreadyArchivedCount: ids.length - activeIds.length, ids };
  });
}
