import { Request, Response, NextFunction } from 'express';
import TransferOrder from '../models/TransferOrder';
import mongoose from 'mongoose';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { receiptError } from '../services/receiptError';
import { dispatchWarehouseTransfer, receiveWarehouseTransfer, reportTransferShortage } from '../services/WarehouseTransferService';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';

import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

export const getTransferOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const docs = await TransferOrder.find(tenantFilter)
      .populate('fromWarehouse', 'name code')
      .populate('toWarehouse', 'name code')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (error) { next(error); }
};

export const getTransferOrderById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter = Object.keys(tenantFilter).length > 0 
      ? { _id: req.params.id, ...tenantFilter }
      : { _id: req.params.id };
    const doc = await TransferOrder.findOne(filter)
      .populate('fromWarehouse', 'name code')
      .populate('toWarehouse', 'name code');
    if (!doc) return res.status(404).json({ success: false, message: 'Transfer Order not found' });
    res.status(200).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const createTransferOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);

    if (!resolveStrictOrgId(req) || orgId !== resolveStrictOrgId(req)) throw receiptError('Organization context is required', 401);
    const { fromWarehouse, toWarehouse, date, items, carrier, trackingNumber, shippingNotes } = req.body || {};
    if (!mongoose.isValidObjectId(fromWarehouse) || !mongoose.isValidObjectId(toWarehouse) ||
        String(fromWarehouse) === String(toWarehouse) || !Array.isArray(items) || !items.length) {
      throw receiptError('Enter different warehouses and at least one item', 400);
    }
    const id = new mongoose.Types.ObjectId();
    const transferNumber = typeof req.body.transferNumber === 'string' && req.body.transferNumber.trim() ||
      'TO-' + id.toString().slice(-12).toUpperCase();
    const evalResult = await ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'transfer_orders', 0, user, userRole);
    const finalApprovalStatus = evalResult.requiresApproval ? 'Pending' : 'Approved';

    const doc = await TransferOrder.create({
      _id: id, fromWarehouse, toWarehouse, date, items: transferLines(items), carrier, trackingNumber, shippingNotes,
      transferNumber, status: 'Draft', approvalStatus: finalApprovalStatus, companyId: orgId, orgId, createdBy: userId
    });

    if (finalApprovalStatus === 'Pending') {
      await ApprovalWorkflowService.submitForApproval({
        orgId,
        module: 'transfer_orders',
        documentId: doc._id.toString(),
        documentNumber: transferNumber,
        amount: 0,
        customerOrVendorName: 'Inter-Warehouse Transfer',
        requestedBy: userId || 'system',
        requestedByName: user?.displayName || user?.name || user?.email,
        creatorRoleId: roleId
      });
    }

    res.status(201).json({ success: true, data: doc });
  } catch (error) { next(error); }
};


function transferLines(items: unknown) {
  if (!Array.isArray(items) || !items.length || items.length > 200) throw receiptError('Enter transfer items', 400);
  return items.map(line => {
    if (!mongoose.isValidObjectId(line?.item) || !Number.isFinite(line.quantity) || line.quantity <= 0) {
      throw receiptError('Enter a valid item and positive quantity', 400);
    }
    return {
      item: line.item, quantity: line.quantity, fromBin: line.fromBin, toBin: line.toBin,
      serialNumbers: line.serialNumbers, batchNo: line.batchNo
    };
  });
}

export const updateTransferOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { fromWarehouse, toWarehouse, date, items, carrier, trackingNumber, shippingNotes } = req.body || {};
    const filter = { ...buildTenantFilter(req), _id: req.params.id, status: 'Draft', approvalStatus: { $ne: 'Pending' } };
    const doc = await TransferOrder.findOneAndUpdate(filter, {
      $set: { fromWarehouse, toWarehouse, date, items: items === undefined ? undefined : transferLines(items), carrier, trackingNumber, shippingNotes }
    }, { returnDocument: 'after', runValidators: true });
    if (!doc) throw receiptError('Only editable draft transfers can be changed', 409);
    res.json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const deleteTransferOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await TransferOrder.findOneAndDelete({
      ...buildTenantFilter(req), _id: req.params.id, status: 'Draft', approvalStatus: { $ne: 'Pending' }
    });
    if (!doc) throw receiptError('Only editable draft transfers can be deleted', 409);
    res.json({ success: true, data: {} });
  } catch (error) { next(error); }
};

function transferContext(req: Request) {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw receiptError('Organization context is required', 401);
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) throw receiptError('Transfer order not found', 404);
  const user = (req as any).user;
  return { orgId, id: id.toLowerCase(), actor: {
    userId: String(user?._id || user?.id || 'system'), name: user?.displayName || user?.name || 'Warehouse operator', role: user?.role || 'Warehouse operator'
  } };
}

export const dispatchTransferOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, id, actor } = transferContext(req);
    const doc = await dispatchWarehouseTransfer(orgId, id, req.body || {}, actor, workspaceHasProduct(req, 'accounts'));
    res.json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const receiveTransferOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, id, actor } = transferContext(req);
    const doc = await receiveWarehouseTransfer(orgId, id, req.body || {}, actor);
    res.json({ success: true, data: doc });
  } catch (error) { next(error); }
};


export const recordTransferShortage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, id, actor } = transferContext(req);
    const data = await reportTransferShortage(orgId, id, req.body || {}, actor);
    res.json({ success: true, data });
  } catch (error) { next(error); }
};
