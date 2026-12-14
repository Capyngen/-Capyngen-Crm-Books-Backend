import { Request, Response, NextFunction } from 'express';
import { getReceivingPutawayLines } from '../services/ReceivingPutawayService';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import {
  confirmPurchaseReceiptPrint, getReceivablePurchaseOrder, inspectPurchaseReceipt, purchaseReceiptFilter,
  purchaseReceivesCollection, receivePurchaseOrder, receiptError
} from '../services/PurchaseReceivingService';

export const getPurchaseReceives = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const docs = await purchaseReceivesCollection().find(buildTenantFilter(orgId)).sort({ createdAt: -1 }).toArray();

    const mapped = docs.map((d: any) => ({
      _id: d._id.toString(),
      id: d._id.toString(),
      grnNumber: d.grnNumber || d.receiveNumber || `GRN-${d._id.toString().slice(-4).toUpperCase()}`,
      receiveNumber: d.receiveNumber || d.grnNumber,
      poNumber: d.poNumber || '',
      purchaseOrderId: d.purchaseOrderId?.toString(),
      vendor: d.vendorName || (typeof d.vendor === 'string' ? d.vendor : d.vendor?.displayName || d.vendor?.companyName || d.vendor?.name || 'Supplier'),
      vendorName: d.vendorName || (typeof d.vendor === 'string' ? d.vendor : d.vendor?.displayName || d.vendor?.companyName || d.vendor?.name || 'Supplier'),
      warehouse: d.warehouseName || (typeof d.warehouse === 'string' ? d.warehouse : d.warehouse?.name || 'Assigned during putaway'),
      warehouseName: d.warehouseName || (typeof d.warehouse === 'string' ? d.warehouse : d.warehouse?.name || 'Assigned during putaway'),
      receivedQty: Number(d.receivedQty ?? d.items?.[0]?.quantityReceived ?? 0),
      qcStatus: d.qcStatus || 'Not Recorded',
      status: d.status || 'Received',
      date: d.date || (d.receiveDate ? new Date(d.receiveDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]),
      acceptedQty: d.acceptedQty,
      rejectedQty: d.rejectedQty,
      items: d.items || [],
      createdAt: d.createdAt
    }));

    res.status(200).json({ success: true, count: mapped.length, data: mapped });
  } catch (error) { next(error); }
};

export const getPurchaseReceiveById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const doc = await purchaseReceivesCollection().findOne(purchaseReceiptFilter(orgId, String(req.params.id)));

    if (!doc) return res.status(404).json({ success: false, message: 'Purchase receive not found' });
    const mapped = {
      ...doc,
      _id: doc._id.toString(),
      id: doc._id.toString(),
      grnNumber: doc.grnNumber || doc.receiveNumber || `GRN-${doc._id.toString().slice(-4).toUpperCase()}`,
      receiveNumber: doc.receiveNumber || doc.grnNumber,
      poNumber: doc.poNumber || '',
      vendorName: doc.vendorName || (typeof doc.vendor === 'string' ? doc.vendor : doc.vendor?.displayName || doc.vendor?.companyName || doc.vendor?.name || 'Supplier'),
      vendor: doc.vendorName || (typeof doc.vendor === 'string' ? doc.vendor : doc.vendor?.displayName || doc.vendor?.companyName || doc.vendor?.name || 'Supplier'),
      warehouseName: doc.warehouseName || (typeof doc.warehouse === 'string' ? doc.warehouse : doc.warehouse?.name || 'Assigned during putaway'),
      warehouse: doc.warehouseName || (typeof doc.warehouse === 'string' ? doc.warehouse : doc.warehouse?.name || 'Assigned during putaway'),
    };
    res.status(200).json({ success: true, data: mapped });
  } catch (error) { next(error); }
};

export const getPurchaseOrderReceiveLines = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const replacement = typeof req.query.replacementReturnId === 'string' ? req.query.replacementReturnId : undefined;
    const data = await getReceivablePurchaseOrder(orgId, String(req.params.poId), replacement);
    res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const createPurchaseReceive = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    if (!Array.isArray(req.body?.items) || !req.body.items.length) throw receiptError('Receipt lines are required', 400);
    const user = (req as any).user;
    const data = await receivePurchaseOrder(orgId, req.body, String(user?._id || user?.email || 'system'));
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
};

export const inspectPurchaseReceive = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const user = (req as any).user;
    const userId = String(user?._id || user?.email || 'system');
    const data = await inspectPurchaseReceipt(orgId, String(req.params.id), req.body?.items, userId, workspaceHasProduct(req, 'accounts'), {
      userId, name: user?.displayName || user?.name || user?.email || 'Warehouse inspector', role: user?.role || 'Inspector'
    });
    res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const confirmPurchaseReceivePrint = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const user = (req as any).user;
    const data = await confirmPurchaseReceiptPrint(orgId, String(req.params.id), String(user?._id || user?.email || 'system'));
    res.json({ success: true, data });
  } catch (error) { next(error); }
};


export const getPutawayReceiptLines = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const lines = await getReceivingPutawayLines(orgId, String(req.params.id));
    res.json({ success: true, data: { lines } });
  } catch (error) { next(error); }
};
