"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deletePutaway = exports.updatePutaway = exports.completePutaway = exports.createPutaway = exports.getPutawayById = exports.getPutaways = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Putaway_1 = __importDefault(require("../models/Putaway"));
const Item_1 = __importDefault(require("../models/Item"));
const StockLedger_1 = __importDefault(require("../models/StockLedger"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const getPutaways = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const andConditions = [tenantFilter];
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
            Putaway_1.default.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Putaway_1.default.countDocuments(filter)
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
    }
    catch (error) {
        next(error);
    }
};
exports.getPutaways = getPutaways;
const getPutawayById = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const id = String(req.params.id);
        const isObjId = mongoose_1.default.isValidObjectId(id);
        const orConditions = [{ putawayNumber: id }, { order: id }];
        if (isObjId)
            orConditions.unshift({ _id: id });
        const doc = await Putaway_1.default.findOne({ $and: [tenantFilter, { $or: orConditions }] });
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Putaway order not found' });
        }
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.getPutawayById = getPutawayById;
const createPutaway = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(orgId);
        let putawayNumber = req.body.putawayNumber || req.body.order;
        if (!putawayNumber) {
            const count = await Putaway_1.default.countDocuments(tenantFilter);
            putawayNumber = `PW-${String(count + 1).padStart(5, '0')}`;
        }
        const doc = await Putaway_1.default.create({
            ...req.body,
            putawayNumber,
            order: putawayNumber,
            quantity: Number(req.body.quantity ?? req.body.qty ?? 1),
            vendorName: req.body.vendorName || req.body.vendor,
            itemName: req.body.itemName || req.body.item,
            companyId: orgId,
            orgId
        });
        res.status(201).json({
            success: true,
            message: 'Putaway created successfully',
            data: doc
        });
    }
    catch (error) {
        next(error);
    }
};
exports.createPutaway = createPutaway;
const completePutaway = async (req, res, next) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        }
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(orgId);
        const id = String(req.params.id);
        const isObjId = mongoose_1.default.isValidObjectId(id);
        const orConditions = [{ putawayNumber: id }, { order: id }];
        if (isObjId)
            orConditions.unshift({ _id: id });
        const existing = await Putaway_1.default.findOne({ $and: [tenantFilter, { $or: orConditions }] });
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Putaway not found' });
        }
        if (existing.status === 'Put Away Completed') {
            return res.status(200).json({ success: true, message: 'Putaway already completed', data: existing });
        }
        const doc = await Putaway_1.default.findOneAndUpdate({ _id: existing._id, ...tenantFilter }, {
            $set: {
                status: 'Put Away Completed',
                completedAt: new Date(),
                completedBy: req.user?.name || req.user?.email || 'Warehouse Operator'
            }
        }, { new: true });
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Putaway not found' });
        }
        const qty = Number(doc.quantity || 1);
        const itemFilter = {};
        if (doc.item && mongoose_1.default.isValidObjectId(doc.item)) {
            itemFilter._id = doc.item;
        }
        else if (doc.itemSku) {
            itemFilter.sku = doc.itemSku;
        }
        else if (doc.itemName) {
            itemFilter.name = doc.itemName;
        }
        if (Object.keys(itemFilter).length > 0) {
            const targetItem = await Item_1.default.findOne({ $and: [tenantFilter, itemFilter] });
            if (targetItem) {
                // Check if GRN already credited stockOnHand during PO convert-to-receive
                const db = mongoose_1.default.connection.db;
                const linkedGrn = db && doc.grnNumber
                    ? await db.collection('purchasereceives').findOne({ $and: [tenantFilter, { grnNumber: doc.grnNumber }] })
                    : null;
                const stockAlreadyCreditedAtReceive = Boolean(linkedGrn?.stockApplied);
                const incFields = {
                    stock: qty,
                    currentStock: qty,
                    stockQuantity: qty,
                };
                if (!stockAlreadyCreditedAtReceive) {
                    incFields.stockOnHand = qty;
                }
                await Item_1.default.updateOne({ _id: targetItem._id }, {
                    $inc: incFields,
                    $set: { updatedAt: new Date() }
                });
                await StockLedger_1.default.create({
                    companyId: doc.companyId || orgId,
                    orgId: doc.orgId || orgId,
                    itemId: targetItem._id,
                    itemSku: targetItem.sku || doc.itemSku || '',
                    itemName: targetItem.name || doc.itemName || '',
                    fromLocation: { type: 'DOCK_BAY', code: doc.stagingDock || 'INBOUND_DOCK' },
                    toLocation: { type: 'STORAGE_BIN', code: doc.targetBin || 'STORAGE_BIN' },
                    bucketFrom: 'INBOUND_DOCK',
                    bucketTo: 'ACTIVE_STORAGE_BINS',
                    quantity: qty,
                    valuationRate: targetItem.costPrice || targetItem.purchaseRate || 0,
                    totalValuation: qty * (targetItem.costPrice || targetItem.purchaseRate || 0),
                    referenceDocType: 'PUTAWAY',
                    referenceDocNumber: doc.putawayNumber,
                    batchNumber: doc.batchNumber || '',
                    actor: {
                        userId: req.user?._id || req.user?.id,
                        name: req.user?.name || req.user?.email || 'Warehouse Operator',
                        role: req.user?.role || 'Warehouse Operator'
                    },
                    timestamp: new Date()
                }).catch((err) => console.warn('Could not record stock ledger for putaway:', err));
            }
        }
        res.status(200).json({
            success: true,
            message: 'Putaway marked Completed and stock placed in sellable bin (ATP Active)',
            data: doc
        });
    }
    catch (error) {
        next(error);
    }
};
exports.completePutaway = completePutaway;
const updatePutaway = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const doc = await Putaway_1.default.findOneAndUpdate({ _id: req.params.id, ...tenantFilter }, req.body, { new: true, runValidators: true });
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Putaway not found' });
        }
        res.status(200).json({ success: true, message: 'Putaway updated', data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.updatePutaway = updatePutaway;
const deletePutaway = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const doc = await Putaway_1.default.findOneAndDelete({ _id: req.params.id, ...tenantFilter });
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Putaway not found' });
        }
        res.status(200).json({ success: true, message: 'Putaway deleted' });
    }
    catch (error) {
        next(error);
    }
};
exports.deletePutaway = deletePutaway;
