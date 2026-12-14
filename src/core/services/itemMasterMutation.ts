import type { Request } from 'express';
import mongoose from 'mongoose';
import Item from '../../domains/inventory/models/Item';
import InventoryCostLayer from '../../domains/inventory/models/InventoryCostLayer';
import { scopedIdFilter } from '../utils/tenantFilter';
import { getWorkspaceActor } from './workspaceActor';
import { lockAccountingState } from '../../domains/books/services/accountingState';

export async function mutateSharedItem(req: Request, action: 'create' | 'edit' | 'archive') {
  const orgId = String((req as any).org?._id || '');
  const actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  if (!actor) throw Object.assign(new Error('Verified workspace membership is required'), { statusCode: 403 });
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    let item = action === 'create' ? null : await Item.findOne(scopedIdFilter(String(req.params.id), orgId)).session(session);
    if (action !== 'create' && !item) throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    const before = item?.toObject() || null;
    if (action === 'create') {
      item = new Item({ ...req.body, orgId, companyId: orgId, createdBy: actor.id,
        source: req.baseUrl.includes('/billing') ? 'billing' : req.baseUrl.includes('/inventory') ? 'inventory' : 'books' });
    } else if (action === 'archive') {
      item!.set({ isActive: false, status: 'Inactive' });
    } else {
      const structuralChange = ['trackingType', 'valuationMethod', 'type', 'unit'].some(key => req.body[key] !== undefined && req.body[key] !== item!.get(key));
      if (structuralChange && (Number(item!.stock || item!.stockOnHand || 0) !== 0 || await InventoryCostLayer.exists({ orgId, itemId: item!._id }).session(session)))
        throw Object.assign(new Error('Reconcile stock and cost history before changing item tracking, valuation, type or unit'), { statusCode: 409 });
      item!.set(req.body);
    }
    await item!.save({ session });
    await mongoose.connection.collection('itemmasteraudits').insertOne({ orgId, itemId: item!._id,
      action, actorId: actor.id, product: req.baseUrl.split('/')[3], before, after: item!.toObject(), date: new Date() }, { session });
    return item!;
  });
}
