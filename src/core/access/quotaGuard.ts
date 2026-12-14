import mongoose, { type ClientSession } from 'mongoose';
import { requestContext } from '../../context';
import { PlanLimitError, PlanQuotaService, QUOTA_RESOURCE_REGISTRY } from '../services/PlanQuotaService';

const keyByCollection = new Map(Object.entries(QUOTA_RESOURCE_REGISTRY).map(([key, entry]) => [entry.collection, key]));

/** The plan limit a new document uses, or null when it is not limited. */
export function quotaForDocument(collection: string, doc: Record<string, any>): { key: string; units: number } | null {
  const key = keyByCollection.get(collection);
  if (!key) return null;
  const entry = QUOTA_RESOURCE_REGISTRY[key];
  if (entry.appliesTo && !entry.appliesTo(doc)) return null;
  return { key, units: entry.measure === 'bytes' ? Number(doc[entry.bytesField || 'fileSizeInBytes'] || 0) / 1024 ** 3 : 1 };
}

/** Monthly limits count by creation time, so a client-supplied createdAt must not move a record to another month. */
const stampCreation = (doc: mongoose.Document) => { if (doc.schema.path('createdAt')) doc.set('createdAt', new Date()); };

const reserve = async (orgId: string, key: string, units: number, session: ClientSession) => {
  try { await PlanQuotaService.reserve(orgId, key, units, session); }
  catch (error) {
    const request = requestContext.getStore();
    if (error instanceof PlanLimitError && request) request.planLimit = { message: error.message, code: error.code };
    throw error;
  }
};

type Save = (this: mongoose.Document, options?: Record<string, any>) => Promise<unknown>;
let installed = false;

/**
 * Applies plan limits where documents are saved, so a limit holds for every way a record can be
 * created: forms, conversions, imports, renewals and background jobs.
 */
export function installQuotaGuard() {
  if (installed) return;
  installed = true;
  const model = mongoose.Model as any;

  const save: Save = model.prototype.save;
  const guardedSave: Save = async function (options) {
    const quota = this.isNew ? quotaForDocument(this.collection.name, this as any) : null;
    const orgId = quota && String((this as any).orgId || (this as any).companyId || requestContext.getStore()?.orgId || '');
    if (!quota || !orgId) return save.call(this, options);
    const session = (options && 'session' in options ? options.session : this.$session()) as ClientSession | null | undefined;
    if (session?.inTransaction()) {
      await reserve(orgId, quota.key, quota.units, session);
      stampCreation(this);
      return save.call(this, options);
    }
    if (!await PlanQuotaService.isLimited(orgId, quota.key)) return save.call(this, options);
    stampCreation(this);
    return mongoose.connection.transaction(async own => {
      await reserve(orgId, quota.key, quota.units, own);
      return save.call(this, { ...options, session: own });
    });
  };
  model.prototype.save = guardedSave;
  model.prototype.$save = guardedSave;

  const insertMany = model.insertMany;
  model.insertMany = async function (this: mongoose.Model<any>, input: any, options?: Record<string, any>) {
    const docs: any[] = Array.isArray(input) ? input : [input];
    const needed = new Map<string, { orgId: string; key: string; units: number }>();
    for (const doc of docs) {
      const quota = quotaForDocument(this.collection.name, doc);
      const orgId = String(doc?.orgId || doc?.companyId || requestContext.getStore()?.orgId || '');
      if (!quota || !orgId) continue;
      const entry = needed.get(orgId) || { orgId, key: quota.key, units: 0 };
      entry.units += quota.units;
      if (doc.createdAt) doc.createdAt = new Date();
      needed.set(orgId, entry);
    }
    const reserveAll = async (session: ClientSession) => {
      for (const entry of needed.values()) await reserve(entry.orgId, entry.key, entry.units, session);
    };
    if (!needed.size) return insertMany.call(this, input, options);
    if (options?.session?.inTransaction()) {
      await reserveAll(options.session);
      return insertMany.call(this, input, options);
    }
    const limited = await Promise.all([...needed.values()].map(entry => PlanQuotaService.isLimited(entry.orgId, entry.key)));
    if (!limited.includes(true)) return insertMany.call(this, input, options);
    return mongoose.connection.transaction(async own => {
      await reserveAll(own);
      return insertMany.call(this, input, { ...options, session: own });
    });
  };
}
