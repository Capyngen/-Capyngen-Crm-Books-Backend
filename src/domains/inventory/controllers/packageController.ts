import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Package from '../models/Package';
import SalesOrder from '../../billing/models/SalesOrder';
import { receiptError } from '../services/receiptError';
import { allocateSerializedPackage, hasTrackedStock, progressSerializedPackage, serializedPickOptions } from '../services/OutboundSerialService';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

export const getPackages = async (req: Request, res: Response) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const packages = await Package.find(tenantFilter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: packages });
  } catch (error: any) {
    console.error('Error fetching packages:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const getPackageById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenantFilter = buildTenantFilter(req);
    const pkg = await Package.findOne({ _id: id, ...tenantFilter }).lean();
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }
    res.json({ success: true, data: pkg });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const createPackage = async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).org?._id || (req as any).user?.companyId || (req as any).headers?.['x-organization-id'] || (req as any).headers?.['x-company-id'];
    const orgIdStr = orgId ? orgId.toString() : '';
    const orgIdObj = (orgIdStr && mongoose.Types.ObjectId.isValid(orgIdStr)) ? new mongoose.Types.ObjectId(orgIdStr) : null;

    const data = req.body || {};
    const scope = resolveStrictOrgId(req);
    if (!scope) throw receiptError('Organization context is required', 401);
    const order = mongoose.isValidObjectId(data.salesOrderId)
      ? await SalesOrder.findOne({ ...buildTenantFilter(scope), _id: data.salesOrderId }).select('items') : null;
    if (data.serialCustody === true || await hasTrackedStock(scope, [...(Array.isArray(data.items) ? data.items : []), ...(order?.items || [])])) {
      const doc = await allocateSerializedPackage(scope, data);
      return res.status(201).json({ success: true, data: doc });
    }
    delete data.serialCustody;
    delete data.shipmentId;
    if (!data.packageNumber) {
      data.packageNumber = `PKG-${Date.now().toString().slice(-6)}`;
    }
    data.companyId = orgIdObj || orgIdStr;
    data.orgId = orgIdStr;

    const newPackage = new Package(data);
    await newPackage.save();

    // If linked to a Sales Order, update fulfillment or packed status
    if (data.salesOrderId || data.salesOrderNumber) {
      try {
        const query = data.salesOrderId 
          ? { _id: data.salesOrderId } 
          : { salesOrderNumber: data.salesOrderNumber };
        await SalesOrder.updateOne({ ...query, ...buildTenantFilter(scope) }, {
          $set: { fulfillmentStatus: 'Partially Fulfilled' }
        });
      } catch (e) {
        console.warn('Could not update sales order fulfillment status:', e);
      }
    }

    res.status(201).json({ success: true, data: newPackage });
  } catch (error: any) {
    console.error('Error creating package:', error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const updatePackage = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenantFilter = buildTenantFilter(req);
    const changes = { ...req.body };
    for (const field of ['serialCustody', 'shipmentId', 'orgId', 'companyId']) delete changes[field];
    const updated = await Package.findOneAndUpdate({ _id: id, ...tenantFilter, serialCustody: { $ne: true } }, { $set: changes }, { new: true }).lean();
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }
    res.json({ success: true, data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const deletePackage = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenantFilter = buildTenantFilter(req);
    const deleted = await Package.findOneAndDelete({ _id: id, ...tenantFilter, serialCustody: { $ne: true } });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }
    res.json({ success: true, message: 'Package deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};


export const getPackagePickOptions = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const items = await serializedPickOptions(orgId, String(req.query.salesOrderId || ''), String(req.query.warehouseId || ''));
    res.json({ success: true, data: { items } });
  } catch (error: any) { res.status(error.statusCode || 500).json({ success: false, message: error.message }); }
};

export function packageCustodyAction(action: 'pick' | 'pack' | 'cancel') {
  return async (req: Request, res: Response) => {
    try {
      const orgId = resolveStrictOrgId(req);
      if (!orgId) throw receiptError('Organization context is required', 401);
      if (!mongoose.isValidObjectId(req.params.id)) throw receiptError('Package not found', 404);
      const user = (req as any).user;
      const actor = { userId: String(user?._id || user?.id || 'system'), name: user?.displayName || user?.name || 'Warehouse operator', role: user?.role || 'Warehouse operator' };
      const data = await progressSerializedPackage(orgId, String(req.params.id), action, req.body || {}, actor);
      res.json({ success: true, data });
    } catch (error: any) { res.status(error.statusCode || 500).json({ success: false, message: error.message }); }
  };
}
