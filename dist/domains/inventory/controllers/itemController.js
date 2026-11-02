"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getItemActivity = exports.getItemTransactions = exports.getItemMovements = exports.assembleKit = exports.deleteItem = exports.updateItem = exports.getItemById = exports.getItems = exports.createItem = void 0;
exports.findItemById = findItemById;
const mongoose_1 = __importDefault(require("mongoose"));
const Item_1 = __importDefault(require("../models/Item"));
const StockLedger_1 = __importDefault(require("../models/StockLedger"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
// @desc    Create new item
// @route   POST /api/v1/inventory/items
const createItem = async (req, res, next) => {
    try {
        const orgId = req.org?._id || req.body.orgId || req.body.companyId;
        const orgIdStr = orgId ? orgId.toString() : '';
        const payload = {
            ...req.body,
            companyId: orgIdStr || req.body.companyId,
            orgId: orgIdStr || req.body.orgId,
            createdBy: req.user?._id
        };
        const item = await Item_1.default.create(payload);
        res.status(201).json({ success: true, data: item });
    }
    catch (error) {
        next(error);
    }
};
exports.createItem = createItem;
// @desc    Get all items
// @route   GET /api/v1/inventory/items
const getItems = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const items = await Item_1.default.find(tenantFilter).sort({ createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: items.length, data: items });
    }
    catch (error) {
        next(error);
    }
};
exports.getItems = getItems;
// Helper to find item across products and items collections
async function findItemById(id, tenantFilter = {}) {
    try {
        let item = await Item_1.default.findOne({ _id: id, ...tenantFilter }).lean();
        if (item)
            return item;
        if (mongoose_1.default.isValidObjectId(id)) {
            const objId = new mongoose_1.default.Types.ObjectId(id);
            item = await mongoose_1.default.connection.collection('items').findOne({ _id: objId, ...tenantFilter })
                || await mongoose_1.default.connection.collection('products').findOne({ _id: objId, ...tenantFilter });
            if (item)
                return item;
        }
        item = await mongoose_1.default.connection.collection('items').findOne({ _id: id, ...tenantFilter })
            || await mongoose_1.default.connection.collection('products').findOne({ _id: id, ...tenantFilter });
        return item;
    }
    catch (err) {
        return null;
    }
}
// @desc    Get single item
// @route   GET /api/v1/inventory/items/:id
const getItemById = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const item = await findItemById(String(req.params.id || ""), tenantFilter);
        if (!item) {
            return res.status(404).json({ success: false, message: 'Item not found' });
        }
        res.status(200).json({ success: true, data: item });
    }
    catch (error) {
        next(error);
    }
};
exports.getItemById = getItemById;
// @desc    Update item
// @route   PUT /api/v1/inventory/items/:id
const updateItem = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        const item = await Item_1.default.findOneAndUpdate(filter, req.body, { new: true, runValidators: true });
        if (!item) {
            return res.status(404).json({ success: false, message: 'Item not found' });
        }
        res.status(200).json({ success: true, data: item });
    }
    catch (error) {
        next(error);
    }
};
exports.updateItem = updateItem;
// @desc    Delete item
// @route   DELETE /api/v1/inventory/items/:id
const deleteItem = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        const item = await Item_1.default.findOneAndDelete(filter);
        if (!item) {
            return res.status(404).json({ success: false, message: 'Item not found' });
        }
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        next(error);
    }
};
exports.deleteItem = deleteItem;
const InventoryBOMService_1 = require("../services/InventoryBOMService");
const assembleKit = async (req, res) => {
    try {
        const { quantity } = req.body;
        const kit = await InventoryBOMService_1.InventoryBOMService.assembleKit(req.params.id, quantity || 1);
        res.status(200).json({ success: true, data: kit });
    }
    catch (e) {
        res.status(400).json({ success: false, message: e.message });
    }
};
exports.assembleKit = assembleKit;
const getItemMovements = async (req, res, next) => {
    try {
        const itemId = String(req.params.id || "");
        const filter = {
            $or: [
                { itemId },
                ...(mongoose_1.default.isValidObjectId(itemId) ? [{ itemId: new mongoose_1.default.Types.ObjectId(itemId) }] : [])
            ]
        };
        const model = StockLedger_1.default || mongoose_1.default.models.StockLedger;
        let movements = [];
        if (model && typeof model.find === 'function') {
            movements = await model.find(filter).sort({ timestamp: -1, createdAt: -1 }).limit(50).lean();
        }
        else {
            movements = await mongoose_1.default.connection.collection('stockledgers').find(filter).sort({ timestamp: -1, createdAt: -1 }).limit(50).toArray();
        }
        res.status(200).json({ success: true, count: movements.length, data: movements });
    }
    catch (error) {
        next(error);
    }
};
exports.getItemMovements = getItemMovements;
const getItemTransactions = async (req, res, next) => {
    try {
        const itemId = String(req.params.id || "");
        const lineFilter = {
            $or: [
                { 'items.item': itemId },
                ...(mongoose_1.default.isValidObjectId(itemId) ? [{ 'items.item': new mongoose_1.default.Types.ObjectId(itemId) }] : []),
                { 'items.itemId': itemId },
                ...(mongoose_1.default.isValidObjectId(itemId) ? [{ 'items.itemId': new mongoose_1.default.Types.ObjectId(itemId) }] : [])
            ]
        };
        const [invoices, orders, purchaseOrders, bills] = await Promise.all([
            mongoose_1.default.connection.collection('invoices').find(lineFilter).sort({ createdAt: -1 }).limit(10).toArray(),
            mongoose_1.default.connection.collection('salesorders').find(lineFilter).sort({ createdAt: -1 }).limit(10).toArray(),
            mongoose_1.default.connection.collection('purchaseorders').find(lineFilter).sort({ createdAt: -1 }).limit(10).toArray(),
            mongoose_1.default.connection.collection('bills').find(lineFilter).sort({ createdAt: -1 }).limit(10).toArray()
        ]);
        res.status(200).json({
            success: true,
            data: {
                invoices,
                salesOrders: orders,
                purchaseOrders,
                bills
            }
        });
    }
    catch (error) {
        next(error);
    }
};
exports.getItemTransactions = getItemTransactions;
const getItemActivity = async (req, res, next) => {
    try {
        const itemId = String(req.params.id || "");
        const item = await findItemById(itemId);
        if (!item)
            return res.status(404).json({ success: false, message: 'Item not found' });
        const model = StockLedger_1.default || mongoose_1.default.models.StockLedger;
        let movements = [];
        const filter = {
            $or: [
                { itemId },
                ...(mongoose_1.default.isValidObjectId(itemId) ? [{ itemId: new mongoose_1.default.Types.ObjectId(itemId) }] : [])
            ]
        };
        if (model && typeof model.find === 'function') {
            movements = await model.find(filter).sort({ timestamp: -1, createdAt: -1 }).limit(25).lean();
        }
        else {
            movements = await mongoose_1.default.connection.collection('stockledgers').find(filter).sort({ timestamp: -1, createdAt: -1 }).limit(25).toArray();
        }
        const activityList = [];
        // 1. Creation
        activityList.push({
            id: `act-it-create-${item._id}`,
            action: 'Item Registered',
            type: 'create',
            title: 'Item Created in Catalog',
            description: `Item "${item.name}" (SKU: ${item.sku || 'N/A'}) was registered.`,
            actorName: 'Product Manager',
            timestamp: item.createdAt || new Date(),
            date: item.createdAt || new Date()
        });
        // 2. Stock Ledger movements
        movements.forEach(m => {
            activityList.push({
                id: `act-m-${m._id}`,
                action: m.referenceDocType || 'Stock Movement',
                type: 'movement',
                title: `${m.referenceDocType} #${m.referenceDocNumber}`,
                description: `Transferred ${m.quantity} units (${m.bucketFrom} ➔ ${m.bucketTo})`,
                actorName: m.actor?.name || 'Warehouse Operator',
                timestamp: m.timestamp || m.createdAt,
                date: m.timestamp || m.createdAt
            });
        });
        activityList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        res.status(200).json({
            success: true,
            data: activityList,
            timeline: activityList,
            count: activityList.length
        });
    }
    catch (error) {
        next(error);
    }
};
exports.getItemActivity = getItemActivity;
