import { reverseReturnDisposition } from '../services/ReturnDispositionReversal';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { disposeHeldReturn } from '../services/ReturnDispositionService';
import InventoryCostLayer from '../models/InventoryCostLayer';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { receiptError } from '../services/receiptError';
import { hasSerializedStock } from '../services/OutboundSerialService';
import { authorizeSerializedReturn, getCustomerReturnSerials, receiveSerializedCustomerReturn } from '../services/SerializedCustomerReturnService';
import { Request, Response } from 'express';
import SalesReturn from '../models/SalesReturn';
import { buildTenantFilter } from '../../../core/utils/tenantFilter';
import { getPagination, paginationMeta } from '../../../core/http/apiResponse';
import { authorizeStandardReturn, getBatchReturnOptions, receiveStandardReturn } from '../services/StandardCustomerReturnService';

export const getSalesReturns = async (req: Request, res: Response) => {
  try {
    const { status, search } = req.query;
    const conditions: Record<string, unknown>[] = [buildTenantFilter(req)];
    if (status && status !== 'All') conditions.push({ status });
    if (typeof search === 'string' && search.trim()) {
      const text = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      conditions.push({
        $or: ['rmaNumber', 'customerName', 'salesOrderNumber'].map(field => ({
          [field]: { $regex: text, $options: 'i' }
        }))
      });
    }

    const filter = { $and: conditions };
    const { page, limit, skip } = getPagination(req.query, 50);
    const [returns, total] = await Promise.all([
      SalesReturn.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      SalesReturn.countDocuments(filter)
    ]);

    res.json({
      success: true,
      count: returns.length,
      data: returns,
      meta: paginationMeta(page, limit, total)
    });
  } catch (error: any) {
    console.error('Error fetching sales returns:', error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const getSalesReturnById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenantFilter = buildTenantFilter(req);
    const sReturn = await SalesReturn.findOne({ _id: id, ...tenantFilter }).lean();
    if (!sReturn) {
      return res.status(404).json({ success: false, message: 'Sales return not found' });
    }
    res.json({ success: true, data: sReturn });
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const createSalesReturn = async (req: Request, res: Response) => {
  try {
    const data = req.body || {};
    const scope = resolveStrictOrgId(req);
    if (!scope) throw receiptError('Organization context is required', 401);
    if (data.serialCustody === true || await hasSerializedStock(scope, [
      ...(Array.isArray(data.items) ? data.items : []), { item: data.item, sku: data.itemSku, name: typeof data.item === 'string' ? data.item : undefined }
    ])) {
      const doc = await authorizeSerializedReturn(scope, data);
      return res.status(201).json({ success: true, data: doc });
    }
    const newReturn = await authorizeStandardReturn(scope, data);

    res.status(201).json({ success: true, data: newReturn });
  } catch (error: any) {
    console.error('Error creating sales return:', error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const updateSalesReturn = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenantFilter = buildTenantFilter(req);
    if (Object.keys(req.body).some(field => !['notes', 'reason'].includes(field))) {
      throw receiptError('Only return notes and reason can be edited. Record quantities and QC through the return workflow.', 400);
    }
    const changes = { notes: req.body.notes, reason: req.body.reason };
    const updated = await SalesReturn.findOneAndUpdate(
      { _id: id, ...tenantFilter, serialCustody: { $ne: true }, receivedAt: { $exists: false } },
      { $set: changes },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Sales return not found' });
    }
    res.json({ success: true, data: updated });
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const deleteSalesReturn = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenantFilter = buildTenantFilter(req);
    const deleted = await SalesReturn.findOneAndDelete({ _id: id, ...tenantFilter,
      status: { $in: ['RMA Requested', 'RMA Approved'] }, receivedAt: { $exists: false }
    });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Sales return not found' });
    }
    res.json({ success: true, message: 'Sales return removed' });
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const receiveAndRestock = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenantFilter = buildTenantFilter(req);

    const sReturn = await SalesReturn.findOne({ _id: id, ...tenantFilter });
    if (!sReturn) {
      return res.status(404).json({ success: false, message: 'Sales return not found' });
    }

    const scope = resolveStrictOrgId(req);
    if (!scope) throw receiptError('Organization context is required', 401);
    if (sReturn.serialCustody) {
      const user = (req as any).user;
      const actor = { userId: String(user?._id || user?.id || 'system'), name: user?.displayName || user?.name || 'Warehouse operator', role: user?.role || 'Warehouse operator' };
      const data = await receiveSerializedCustomerReturn(scope, String(id), req.body || {}, actor);
      return res.json({ success: true, data });
    }
    const user = (req as any).user;
    const data = await receiveStandardReturn(scope, String(id), req.body?.items, {
      userId: String(user?._id || user?.id), name: user?.name || user?.email || 'Warehouse operator', role: user?.role || 'Warehouse operator'
    });
    res.json({ success: true, data });

  } catch (error: any) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Server error' });
  }
};


export const getSerializedRmaOptions = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const items = await getCustomerReturnSerials(orgId, String(req.query.salesOrderId || ''));
    const batches = await getBatchReturnOptions(orgId, String(req.query.salesOrderId || ''));
    res.json({ success: true, data: { items, batches } });
  } catch (error: any) { res.status(error.statusCode || 500).json({ success: false, message: error.message }); }
};

export const getHeldReturnStock = async (req: Request, res: Response) => {
  try {
    const { orgId } = await returnDispositionAccess(req, 'view');
    const record = await SalesReturn.findOne({ _id: req.params.id, ...buildTenantFilter(req) }).select('dispositions').lean();
    if (!record) throw receiptError('Return not found', 404);
    const rows = await InventoryCostLayer.find({ orgId, sourceId: String(req.params.id), sourceType: 'CustomerReturn', custody: 'Quarantine', remainingQty: { $gt: 0 } }).populate({ path: 'itemId', match: buildTenantFilter(req), select: 'name sku' }).lean();
    res.json({ success: true, data: { layers: rows, history: (record as any).dispositions || [] } });
  } catch (error: any) { res.status(error.statusCode || 500).json({ success: false, message: error.message }); }
};
async function returnDispositionAccess(req: Request, action: string) {
  const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
  if (!orgId || !actor) throw receiptError('Verified workspace membership is required', 401);
  if (!actor.isAdmin && !['fulfillment', 'sales'].some(module => actor.permissions.inventory?.[module]?.sales_returns?.[action] === true)) throw receiptError('Inventory return ' + action + ' permission is required', 403);
  return { orgId, actor };
}
export const disposeReturnStock = async (req: Request, res: Response) => {
  try { const { orgId, actor } = await returnDispositionAccess(req, 'approve');
    res.json({ success: true, data: await disposeHeldReturn(orgId, String(req.params.id), { userId: actor.id, name: actor.name, role: actor.role }, req.body) });
  } catch (error: any) { res.status(error.statusCode || 500).json({ success: false, message: error.message }); }
};

export const reversePhysicalDisposition = async (req: Request, res: Response) => {
  try { const { orgId, actor } = await returnDispositionAccess(req, 'approve'); res.json({ success: true, data: await reverseReturnDisposition(orgId, String(req.params.id), String(req.params.requestId), { userId: actor.id, name: actor.name, role: actor.role }, req.body.reason) }); }
  catch (error: any) { res.status(error.statusCode || 500).json({ success: false, message: error.message }); }
};
