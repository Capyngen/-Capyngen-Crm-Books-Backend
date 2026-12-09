"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPurchaseReceive = exports.getPurchaseReceiveById = exports.getPurchaseReceives = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const getPurchaseReceives = async (req, res, next) => {
    try {
        const db = mongoose_1.default.connection.db;
        if (!db)
            return res.status(500).json({ success: false, message: 'DB connection unavailable' });
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const docs = await db.collection('purchasereceives').find(tenantFilter).sort({ createdAt: -1 }).toArray();
        const mapped = docs.map((d) => ({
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
    }
    catch (error) {
        next(error);
    }
};
exports.getPurchaseReceives = getPurchaseReceives;
const getPurchaseReceiveById = async (req, res, next) => {
    try {
        const db = mongoose_1.default.connection.db;
        if (!db)
            return res.status(500).json({ success: false, message: 'DB connection unavailable' });
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const idStr = String(req.params.id);
        const query = {
            $and: [
                tenantFilter,
                {
                    $or: [
                        mongoose_1.default.isValidObjectId(idStr) ? { _id: new mongoose_1.default.Types.ObjectId(idStr) } : null,
                        { _id: idStr },
                        { id: idStr },
                        { grnNumber: idStr }
                    ].filter(Boolean)
                }
            ]
        };
        const doc = await db.collection('purchasereceives').findOne(query);
        if (!doc)
            return res.status(404).json({ success: false, message: 'Purchase receive not found' });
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
    }
    catch (error) {
        next(error);
    }
};
exports.getPurchaseReceiveById = getPurchaseReceiveById;
const createPurchaseReceive = async (req, res, next) => {
    try {
        const db = mongoose_1.default.connection.db;
        if (!db)
            return res.status(500).json({ success: false, message: 'DB connection unavailable' });
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const newDoc = {
            ...req.body,
            _id: new mongoose_1.default.Types.ObjectId(),
            orgId,
            companyId: mongoose_1.default.Types.ObjectId.isValid(orgId) ? new mongoose_1.default.Types.ObjectId(orgId) : orgId,
            grnNumber: req.body.grnNumber || req.body.receiveNumber || `GRN-${Date.now().toString().slice(-4)}`,
            stockApplied: false,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        await db.collection('purchasereceives').insertOne(newDoc);
        res.status(201).json({ success: true, data: newDoc });
    }
    catch (error) {
        next(error);
    }
};
exports.createPurchaseReceive = createPurchaseReceive;
