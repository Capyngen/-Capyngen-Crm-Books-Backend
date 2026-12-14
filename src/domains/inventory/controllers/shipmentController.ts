import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Shipment from '../models/Shipment';
import StockLedger from '../models/StockLedger';
import Package from '../models/Package';
import { dispatchSerializedPackage, hasTrackedStock } from '../services/OutboundSerialService';
import { receiptError } from '../services/receiptError';
import SalesOrder from '../../billing/models/SalesOrder';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { saveStandardShipment } from '../services/StandardShipmentService';

export const getShipments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const docs = await Shipment.find(tenantFilter)
      .populate('items.item', 'name sku unit salesRate')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (error) { next(error); }
};

export const getShipmentById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const doc = await Shipment.findOne(filter).populate('items.item', 'name sku unit salesRate');
    if (!doc) return res.status(404).json({ success: false, message: 'Shipment not found' });
    res.status(200).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const createShipment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const tenantFilter = buildTenantFilter(orgId);

    const { packageId, packageNumber: linkedPackage, salesOrderId, salesOrderNumber, items } = req.body || {};
    const pkg = mongoose.isValidObjectId(packageId)
      ? await Package.findOne({ ...tenantFilter, _id: packageId }) : linkedPackage
        ? await Package.findOne({ ...tenantFilter, packageNumber: linkedPackage }) : null;
    if (pkg?.serialCustody) {
      const user = (req as any).user;
      const actor = { userId: String(user?._id || user?.id || 'system'), name: user?.displayName || user?.name || 'Warehouse operator', role: user?.role || 'Warehouse operator' };
      const doc = await dispatchSerializedPackage(orgId, String(pkg._id), req.body, actor);
      return res.status(201).json({ success: true, data: doc });
    }
    const linkedOrderId = salesOrderId || pkg?.salesOrderId;
    const order = mongoose.isValidObjectId(linkedOrderId)
      ? await SalesOrder.findOne({ ...tenantFilter, _id: linkedOrderId }).select('items customer')
      : salesOrderNumber ? await SalesOrder.findOne({ ...tenantFilter, salesOrderNumber }).select('items customer') : null;
    if ((linkedOrderId || salesOrderNumber) && !order) throw receiptError('Select a sales order in this workspace', 400);
    if (await hasTrackedStock(orgId, [...(Array.isArray(items) ? items : []), ...(pkg?.items || []), ...(order?.items || [])])) {
      throw receiptError('Dispatch serialized goods through an allocated, picked and packed package');
    }

    const user = (req as any).user;
    const doc = await saveStandardShipment(orgId, undefined, req.body || {}, {
      userId: String(user?._id || user?.id), name: user?.name || user?.email || 'Warehouse operator', role: user?.role || 'Warehouse operator'
    });

    res.status(201).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const updateShipment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const existing = await Shipment.findOne(filter);
    if (existing?.get('serialCustody')) {
      if (req.body.status && req.body.status !== 'Delivered' && req.body.status !== existing.status) {
        throw receiptError('Use the shipment custody workflow');
      }
      existing.status = req.body.status || existing.status;
      if (typeof req.body.notes === 'string') existing.notes = req.body.notes;
      await existing.save();
      return res.json({ success: true, data: existing });
    }
    const orgId = resolveStrictOrgId(req);
    if (!orgId) throw receiptError('Organization context is required', 401);
    const user = (req as any).user;
    const doc = await saveStandardShipment(orgId, String(req.params.id), req.body || {}, {
      userId: String(user?._id || user?.id), name: user?.name || user?.email || 'Warehouse operator', role: user?.role || 'Warehouse operator'
    });

    res.status(200).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const deleteShipment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const existing = await Shipment.findOne(filter);
    if (existing && await StockLedger.exists({ ...tenantFilter, referenceDocType: 'SHIPMENT', referenceDocNumber: existing.shipmentNumber })) {
      throw receiptError('Keep shipments with recorded stock movements in dispatch history');
    }
    const doc = await Shipment.findOneAndDelete({ ...filter, serialCustody: { $ne: true }, status: { $nin: ['Shipped', 'Delivered'] } });
    if (!doc) {
      if (await Shipment.exists(filter)) throw receiptError('Dispatched or serialized shipments must remain in shipment history');
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error) { next(error); }
};

export const integrateCarrier = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };

    const doc = await Shipment.findOne(filter);
    if (!doc) return res.status(404).json({ success: false, message: 'Shipment not found' });

    const carrier = req.body.carrier || 'BlueDart Express';
    const trackingNo = req.body.trackingNumber || ('BD' + Math.floor(100000000 + Math.random() * 900000000));
    const trackingUrl = carrier.toLowerCase().includes('fedex')
      ? `https://www.fedex.com/fedextrack/?trknbr=${trackingNo}`
      : carrier.toLowerCase().includes('delhivery')
      ? `https://www.delhivery.com/track/package/${trackingNo}`
      : `https://www.bluedart.com/tracking?track=${trackingNo}`;

    doc.carrier = carrier;
    doc.trackingNumber = trackingNo;
    doc.trackingUrl = trackingUrl;
    doc.shippingCost = Number(req.body.shippingCost || 250);
    doc.shippingMethod = req.body.shippingMethod || doc.shippingMethod || 'Air Express';
    doc.status = 'Shipped';
    doc.shippingLabelUrl = `/api/v1/books/inventory/shipments/${doc._id}/label`;

    await doc.save();
    res.status(200).json({ 
      success: true, 
      data: doc, 
      message: `Carrier ${carrier} booked successfully. Tracking: ${trackingNo}` 
    });
  } catch (error) { next(error); }
};

export const getPackingSlip = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };

    const doc = await Shipment.findOne(filter).populate('items.item', 'name sku unit');
    if (!doc) return res.status(404).json({ success: false, message: 'Shipment not found' });

    const packingSlip = {
      shipmentNumber: doc.shipmentNumber,
      packageNumber: doc.packageNumber,
      date: doc.date,
      customerName: doc.customerName,
      deliveryAddress: doc.deliveryAddress,
      carrier: doc.carrier,
      trackingNumber: doc.trackingNumber,
      weight: doc.weight,
      dimensions: doc.dimensions,
      items: (doc.items || []).map((li: any) => ({
        itemName: li.item?.name || 'Item',
        sku: li.item?.sku || '',
        quantity: li.quantity,
        unit: li.unit || 'pcs',
        serialNumbers: li.serialNumbers || [],
        batchNo: li.batchNo || ''
      })),
      printedAt: new Date(),
      status: doc.status
    };

    res.status(200).json({ success: true, data: packingSlip });
  } catch (error) { next(error); }
};
