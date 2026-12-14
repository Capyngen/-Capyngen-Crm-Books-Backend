import express, { Request, Response } from 'express';
import mongoose from 'mongoose';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

const PROTECTED_FIELDS = new Set(['_id', 'id', 'orgId', 'companyId', 'tenantId', 'createdAt', 'updatedAt']);

/** Accepts plain catalog fields only; identity, tenant and audit fields are set by the server. */
export function catalogFields(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
  return Object.fromEntries(Object.entries(body).filter(([key]) =>
    !PROTECTED_FIELDS.has(key) && !key.startsWith('$') && !key.includes('.')));
}

/** Matches one record inside the signed-in workspace; a record of another workspace is never matched. */
export function catalogRecordFilter(id: string, orgId: string): Record<string, any> {
  const identities: Record<string, any>[] = [{ _id: id }, { id }];
  if (mongoose.isValidObjectId(id)) identities.unshift({ _id: new mongoose.Types.ObjectId(id) });
  return { $and: [{ $or: identities }, buildTenantFilter(orgId)] };
}

/** Tenant-scoped CRUD for the Billing catalog collections that have no dedicated model. */
export function catalogCollectionRoutes(collectionName: string, label: string) {
  const router = express.Router();
  const collection = () => mongoose.connection.collection<any>(collectionName);
  const handle = (work: (req: Request, res: Response, orgId: string) => Promise<unknown>) => async (req: Request, res: Response) => {
    try {
      const orgId = resolveStrictOrgId(req);
      if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
      await work(req, res, orgId);
    } catch (error: any) {
      res.status(error.statusCode || 500).json({ success: false, message: error.message });
    }
  };
  const notFound = (res: Response) => res.status(404).json({ success: false, message: label + ' not found' });

  router.get('/', handle(async (_req, res, orgId) => {
    const items = await collection().find(buildTenantFilter(orgId)).toArray();
    res.json({ success: true, count: items.length, data: items });
  }));

  router.post('/', handle(async (req, res, orgId) => {
    const now = new Date();
    const doc = { ...catalogFields(req.body), orgId, companyId: orgId, createdAt: now, updatedAt: now };
    const result = await collection().insertOne(doc);
    res.status(201).json({ success: true, data: { ...doc, _id: result.insertedId } });
  }));

  router.get('/:id', handle(async (req, res, orgId) => {
    const doc = await collection().findOne(catalogRecordFilter(String(req.params.id), orgId));
    if (!doc) return notFound(res);
    res.json({ success: true, data: doc });
  }));

  router.put('/:id', handle(async (req, res, orgId) => {
    const filter = catalogRecordFilter(String(req.params.id), orgId);
    const result = await collection().updateOne(filter, { $set: { ...catalogFields(req.body), updatedAt: new Date() } });
    if (!result.matchedCount) return notFound(res);
    res.json({ success: true, data: await collection().findOne(filter) });
  }));

  router.delete('/:id', handle(async (req, res, orgId) => {
    const result = await collection().deleteOne(catalogRecordFilter(String(req.params.id), orgId));
    if (!result.deletedCount) return notFound(res);
    res.json({ success: true, data: {} });
  }));

  return router;
}
