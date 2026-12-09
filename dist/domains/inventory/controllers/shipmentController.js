"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPackingSlip = exports.integrateCarrier = exports.deleteShipment = exports.updateShipment = exports.createShipment = exports.getShipmentById = exports.getShipments = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Shipment_1 = __importDefault(require("../models/Shipment"));
const Package_1 = __importDefault(require("../models/Package"));
const Item_1 = __importDefault(require("../models/Item"));
const StockLedger_1 = __importDefault(require("../models/StockLedger"));
const DeliveryChallan_1 = __importDefault(require("../models/DeliveryChallan"));
const SalesOrder_1 = __importDefault(require("../../billing/models/SalesOrder"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const getShipments = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const docs = await Shipment_1.default.find(tenantFilter)
            .populate('items.item', 'name sku unit salesRate')
            .sort({ createdAt: -1 });
        res.status(200).json({ success: true, count: docs.length, data: docs });
    }
    catch (error) {
        next(error);
    }
};
exports.getShipments = getShipments;
const getShipmentById = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = { _id: req.params.id, ...tenantFilter };
        const doc = await Shipment_1.default.findOne(filter).populate('items.item', 'name sku unit salesRate');
        if (!doc)
            return res.status(404).json({ success: false, message: 'Shipment not found' });
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.getShipmentById = getShipmentById;
const createShipment = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(orgId);
        let shipmentNumber = req.body.shipmentNumber;
        if (!shipmentNumber) {
            const count = await Shipment_1.default.countDocuments(tenantFilter);
            shipmentNumber = `SHP-${String(count + 1).padStart(5, '0')}`;
        }
        let packageNumber = req.body.packageNumber;
        if (!packageNumber) {
            const count = await Shipment_1.default.countDocuments(tenantFilter);
            packageNumber = `PKG-${String(count + 1).padStart(5, '0')}`;
        }
        const payload = {
            ...req.body,
            shipmentNumber,
            packageNumber,
            companyId: orgId,
            orgId
        };
        const doc = await Shipment_1.default.create(payload);
        // 1. Update linked Package status to 'Shipped' (scoped to tenant)
        if (req.body.packageId || req.body.packageNumber) {
            try {
                const pkgOr = [];
                if (req.body.packageId && mongoose_1.default.isValidObjectId(req.body.packageId)) {
                    pkgOr.push({ _id: req.body.packageId });
                }
                if (req.body.packageNumber) {
                    pkgOr.push({ packageNumber: req.body.packageNumber });
                }
                if (pkgOr.length > 0) {
                    await Package_1.default.updateOne({ $and: [tenantFilter, { $or: pkgOr }] }, {
                        $set: {
                            status: 'Shipped',
                            trackingNumber: req.body.trackingNumber || '',
                            carrier: req.body.carrier || ''
                        }
                    });
                }
            }
            catch (err) {
                console.warn('Could not update package status on shipment dispatch:', err);
            }
        }
        // 2. Update linked Sales Order fulfillment status to 'Fulfilled' (scoped to tenant)
        if (req.body.salesOrderId || req.body.salesOrderNumber) {
            try {
                const soOr = [];
                if (req.body.salesOrderId && mongoose_1.default.isValidObjectId(req.body.salesOrderId)) {
                    soOr.push({ _id: req.body.salesOrderId });
                }
                if (req.body.salesOrderNumber) {
                    soOr.push({ salesOrderNumber: req.body.salesOrderNumber });
                }
                if (soOr.length > 0) {
                    await SalesOrder_1.default.updateOne({ $and: [tenantFilter, { $or: soOr }] }, {
                        $set: { fulfillmentStatus: 'Fulfilled' }
                    });
                }
            }
            catch (err) {
                console.warn('Could not update sales order fulfillment status on dispatch:', err);
            }
        }
        // 3. Physical Inventory Deduction & Double-Entry Stock Ledger Posting (COGS)
        // Skip deduction if a DeliveryChallan already deducted stock for this Sales Order
        let alreadyDispatchedByChallan = false;
        if (req.body.salesOrderId && mongoose_1.default.isValidObjectId(req.body.salesOrderId)) {
            const existingDc = await DeliveryChallan_1.default.findOne({
                $and: [tenantFilter, { salesOrderId: req.body.salesOrderId, status: 'Delivered' }]
            }).lean();
            alreadyDispatchedByChallan = Boolean(existingDc);
        }
        const itemsToDeduct = !alreadyDispatchedByChallan && Array.isArray(req.body.items) && req.body.items.length > 0
            ? req.body.items
            : [];
        for (const line of itemsToDeduct) {
            try {
                const lineQty = Number(line.quantity || 1);
                const itemOr = [];
                const rawItemId = line.item?._id || line.itemId || line.item;
                if (rawItemId && mongoose_1.default.isValidObjectId(rawItemId)) {
                    itemOr.push({ _id: rawItemId });
                }
                if (line.sku)
                    itemOr.push({ sku: line.sku });
                if (line.name)
                    itemOr.push({ name: line.name });
                if (itemOr.length > 0) {
                    const matchedItem = await Item_1.default.findOne({ $and: [tenantFilter, { $or: itemOr }] });
                    if (matchedItem) {
                        // Deduct physical on-hand and committed stock
                        await Item_1.default.updateOne({ _id: matchedItem._id }, {
                            $inc: {
                                stockOnHand: -lineQty,
                                committedStock: -lineQty,
                                stock: -lineQty
                            },
                            $set: { updatedAt: new Date() }
                        });
                        // Record Double-Entry Stock Ledger (STORAGE_BIN -> CUSTOMER / COGS)
                        const unitValuation = matchedItem.costPrice || matchedItem.purchaseRate || 0;
                        await StockLedger_1.default.create({
                            companyId: orgId,
                            orgId,
                            itemId: matchedItem._id,
                            itemSku: matchedItem.sku || line.sku || '',
                            itemName: matchedItem.name || line.name || '',
                            fromLocation: { type: 'STORAGE_BIN', code: req.body.warehouse || 'Central Warehouse' },
                            toLocation: { type: 'CUSTOMER', code: req.body.customerName || 'Customer Dispatch' },
                            bucketFrom: 'COMMITTED',
                            bucketTo: 'DISPATCHED_COGS',
                            quantity: lineQty,
                            valuationRate: unitValuation,
                            totalValuation: lineQty * unitValuation,
                            referenceDocType: 'SHIPMENT',
                            referenceDocNumber: shipmentNumber,
                            batchNumber: line.batchNumber || line.batchNo || '',
                            actor: {
                                userId: req.user?._id || req.user?.id,
                                name: req.user?.name || req.user?.email || 'Logistics Dispatcher',
                                role: 'Logistics Dispatcher'
                            },
                            timestamp: new Date()
                        }).catch((e) => console.warn('Could not record stock ledger for shipment:', e));
                    }
                }
            }
            catch (e) {
                console.warn('Error during line item stock deduction on shipment:', e);
            }
        }
        res.status(201).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.createShipment = createShipment;
const updateShipment = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = { _id: req.params.id, ...tenantFilter };
        const doc = await Shipment_1.default.findOneAndUpdate(filter, req.body, { new: true, runValidators: true });
        if (!doc)
            return res.status(404).json({ success: false, message: 'Shipment not found' });
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.updateShipment = updateShipment;
const deleteShipment = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = { _id: req.params.id, ...tenantFilter };
        const doc = await Shipment_1.default.findOneAndDelete(filter);
        if (!doc)
            return res.status(404).json({ success: false, message: 'Shipment not found' });
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        next(error);
    }
};
exports.deleteShipment = deleteShipment;
const integrateCarrier = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = { _id: req.params.id, ...tenantFilter };
        const doc = await Shipment_1.default.findOne(filter);
        if (!doc)
            return res.status(404).json({ success: false, message: 'Shipment not found' });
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
    }
    catch (error) {
        next(error);
    }
};
exports.integrateCarrier = integrateCarrier;
const getPackingSlip = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = { _id: req.params.id, ...tenantFilter };
        const doc = await Shipment_1.default.findOne(filter).populate('items.item', 'name sku unit');
        if (!doc)
            return res.status(404).json({ success: false, message: 'Shipment not found' });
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
            items: (doc.items || []).map((li) => ({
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
    }
    catch (error) {
        next(error);
    }
};
exports.getPackingSlip = getPackingSlip;
