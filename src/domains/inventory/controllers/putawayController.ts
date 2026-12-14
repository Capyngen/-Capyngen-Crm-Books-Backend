import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Putaway from '../models/Putaway';
import { createReceivingPutaway, completeReceivingPutaway } from '../services/ReceivingPutawayService';
import { receiptError } from '../services/PurchaseReceivingService';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

export const getPutaways = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const andConditions: any[] = [tenantFilter];

    if (req.query.status) {
      andConditions.push({ status: req.query.status });
    }
    if (req.query.vendor) {
      andConditions.push({
        $or: [
          { vendor: req.query.vendor },
          { vendorName: { $regex: String(req.query.vendor), $options: 'i' } }
        ]
      });
    }
    if (req.query.search) {
      const s = String(req.query.search);
      andConditions.push({
        $or: [
          { putawayNumber: { $regex: s, $options: 'i' } },
          { grnNumber: { $regex: s, $options: 'i' } },
          { itemName: { $regex: s, $options: 'i' } },
          { vendorName: { $regex: s, $options: 'i' } },
          { targetBin: { $regex: s, $options: 'i' } },
          { batchNumber: { $regex: s, $options: 'i' } }
        ]
      });
    }

    const filter = { $and: andConditions };
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.max(1, parseInt(String(req.query.limit || '50'), 10));
    const skip = (page - 1) * limit;

    const [docs, totalCount] = await Promise.all([
      Putaway.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Putaway.countDocuments(filter)
    ]);

    res.status(200).json({
      success: true,
      message: 'Putaways retrieved successfully',
      data: docs,
      count: docs.length,
      meta: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getPutawayById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const id = String(req.params.id);
    const isObjId = mongoose.isValidObjectId(id);
    const orConditions: any[] = [{ putawayNumber: id }, { order: id }];
    if (isObjId) orConditions.unshift({ _id: id });

    const doc = await Putaway.findOne({ $and: [tenantFilter, { $or: orConditions }] });
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Putaway order not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error) {
    next(error);
  }
};

export const createPutaway = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const data = await createReceivingPutaway(orgId, req.body || {});
    res.status(201).json({ success: true, message: 'Putaway task created.', data });
  } catch (error) {
    next(error);
  }
};

export const completePutaway = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const user = (req as any).user;
    const data = await completeReceivingPutaway(orgId, String(req.params.id), {
      userId: user?._id || user?.id,
      name: user?.name || user?.email || 'Warehouse Operator',
      role: user?.role || 'Warehouse Operator'
    });
    res.json({ success: true, message: 'Putaway completed.', data });
  } catch (error) {
    next(error);
  }
};

export const updatePutaway = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const doc = await Putaway.findOneAndUpdate(
      { _id: req.params.id, ...tenantFilter, status: 'Pending Putaway' },
      { targetBin: req.body.targetBin, notes: req.body.notes },
      { new: true, runValidators: true }
    );
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Putaway not found' });
    }
    res.status(200).json({ success: true, message: 'Putaway updated', data: doc });
  } catch (error) {
    next(error);
  }
};

export const deletePutaway = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const doc = await Putaway.findOneAndDelete({ _id: req.params.id, ...tenantFilter, status: 'Pending Putaway' });
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Putaway not found' });
    }
    res.status(200).json({ success: true, message: 'Putaway deleted' });
  } catch (error) {
    next(error);
  }
};
