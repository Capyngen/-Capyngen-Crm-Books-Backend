import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

export const getPurchaseReceives = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const db = mongoose.connection.db;
    if (!db) return res.status(500).json({ success: false, message: 'DB connection unavailable' });

    const tenantFilter = buildTenantFilter(req);
    const docs = await db.collection('purchasereceives').find(tenantFilter).sort({ createdAt: -1 }).toArray();

    const mapped = docs.map((d: any) => ({
      _id: d._id.toString(),
      id: d._id.toString(),
      grnNumber: d.grnNumber || d.receiveNumber || `GRN-${d._id.toString().slice(-4).toUpperCase()}`,
      receiveNumber: d.receiveNumber || d.grnNumber,
      poNumber: d.poNumber || '',
      vendor: d.vendorName || (typeof d.vendor === 'string' ? d.vendor : d.vendor?.displayName || d.vendor?.companyName || d.vendor?.name || 'Supplier'),
      vendorName: d.vendorName || (typeof d.vendor === 'string' ? d.vendor : d.vendor?.displayName || d.vendor?.companyName || d.vendor?.name || 'Supplier'),
      warehouse: d.warehouseName || (typeof d.warehouse === 'string' ? d.warehouse : d.warehouse?.name || 'Primary Warehouse'),
      warehouseName: d.warehouseName || (typeof d.warehouse === 'string' ? d.warehouse : d.warehouse?.name || 'Primary Warehouse'),
      receivedQty: Number(d.receivedQty ?? d.items?.[0]?.quantityReceived ?? 0),
      qcStatus: d.qcStatus || 'QC Passed',
      status: d.status || 'Received',
      date: d.date || (d.receiveDate ? new Date(d.receiveDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]),
      items: d.items || [],
      createdAt: d.createdAt
    }));

    res.status(200).json({ success: true, count: mapped.length, data: mapped });
  } catch (error) { next(error); }
};

export const getPurchaseReceiveById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const db = mongoose.connection.db;
    if (!db) return res.status(500).json({ success: false, message: 'DB connection unavailable' });

    const tenantFilter = buildTenantFilter(req);
    const idStr = String(req.params.id);
    const query = {
      $and: [
        tenantFilter,
        {
          $or: [
            mongoose.isValidObjectId(idStr) ? { _id: new mongoose.Types.ObjectId(idStr) } : null,
            { _id: idStr },
            { id: idStr },
            { grnNumber: idStr }
          ].filter(Boolean)
        }
      ]
    };
    const doc = await db.collection('purchasereceives').findOne(query);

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
      warehouseName: doc.warehouseName || (typeof doc.warehouse === 'string' ? doc.warehouse : doc.warehouse?.name || 'Primary Warehouse'),
      warehouse: doc.warehouseName || (typeof doc.warehouse === 'string' ? doc.warehouse : doc.warehouse?.name || 'Primary Warehouse'),
    };
    res.status(200).json({ success: true, data: mapped });
  } catch (error) { next(error); }
};

export const createPurchaseReceive = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const db = mongoose.connection.db;
    if (!db) return res.status(500).json({ success: false, message: 'DB connection unavailable' });

    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }

    const newDoc = {
      ...req.body,
      _id: new mongoose.Types.ObjectId(),
      orgId,
      companyId: mongoose.Types.ObjectId.isValid(orgId) ? new mongoose.Types.ObjectId(orgId) : orgId,
      grnNumber: req.body.grnNumber || req.body.receiveNumber || `GRN-${Date.now().toString().slice(-4)}`,
      stockApplied: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await db.collection('purchasereceives').insertOne(newDoc);
    res.status(201).json({ success: true, data: newDoc });
  } catch (error) { next(error); }
};
