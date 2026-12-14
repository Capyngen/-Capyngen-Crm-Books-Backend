import { previewTrackingReconciliation, reconcileTracking } from '../services/TrackingReconciliationService';
import { previewHistoricalStockCost, establishHistoricalStockCost } from '../services/HistoricalStockCostService';
import { mutateSharedItem } from '../../../core/services/itemMasterMutation';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Item from '../models/Item';
import StockLedger from '../models/StockLedger';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

// @desc    Create new item
// @route   POST /api/v1/inventory/items
export const createItem = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await mutateSharedItem(req, 'create');
    res.status(201).json({ success: true, data: item });
  } catch (error) { 
    next(error); 
  }
};

// @desc    Get all items
// @route   GET /api/v1/inventory/items
export const getItems = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);

    const items = await Item.find(tenantFilter).sort({ createdAt: -1 }).lean();

    res.status(200).json({ success: true, count: items.length, data: items });
  } catch (error) { 
    next(error); 
  }
};

// Helper to find item across products and items collections
export async function findItemById(id: string, tenantFilter: any = { _id: { $in: [] } }) {
  try {
    let item: any = await Item.findOne({ _id: id, ...tenantFilter }).lean();
    if (item) return item;

    if (mongoose.isValidObjectId(id)) {
      const objId = new mongoose.Types.ObjectId(id);
      item = await mongoose.connection.collection('items').findOne({ _id: objId, ...tenantFilter })
          || await mongoose.connection.collection('products').findOne({ _id: objId, ...tenantFilter });
      if (item) return item;
    }

    item = await mongoose.connection.collection('items').findOne({ _id: id as any, ...tenantFilter })
        || await mongoose.connection.collection('products').findOne({ _id: id as any, ...tenantFilter });
    return item;
  } catch (err) {
    return null;
  }
}

// @desc    Get single item
// @route   GET /api/v1/inventory/items/:id
export const getItemById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const item = await findItemById(String(req.params.id || ""), tenantFilter);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }

    res.status(200).json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

// @desc    Update item
// @route   PUT /api/v1/inventory/items/:id
export const updateItem = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await mutateSharedItem(req, 'edit');
    if (!item) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }

    res.status(200).json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete item
// @route   DELETE /api/v1/inventory/items/:id
export const deleteItem = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await mutateSharedItem(req, 'archive');
    if (!item) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }

    res.status(200).json({ success: true, data: { id: item._id, archived: true }, message: 'Item archived; shared history is preserved' });
  } catch (error) {
    next(error);
  }
};

import { InventoryBOMService } from '../services/InventoryBOMService';
export const assembleKit = async (req: Request, res: Response) => {
    try {
        const { quantity } = req.body;
        const orgId = resolveStrictOrgId(req);
        if (!orgId) return res.status(401).json({ success: false, message: 'Verified workspace is required' });
        const actor = await getWorkspaceActor(req, orgId);
        if (!actor) return res.status(403).json({ success: false, message: 'Workspace membership is required' });
        const kit = await InventoryBOMService.assembleKit(req.params.id, quantity, { orgId, requestId: req.body.requestId, sourceWarehouseId: req.body.sourceWarehouseId, sourceBin: req.body.sourceBin, targetWarehouseId: req.body.targetWarehouseId, targetBin: req.body.targetBin, actor: { userId: actor.id, name: actor.name, role: actor.role } });
        res.status(200).json({ success: true, data: kit });
    } catch (e: any) { res.status(400).json({ success: false, message: e.message }); }
};

export const getItemMovements = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const itemId = String(req.params.id || "");
    const filter = {
      $or: [
        { itemId },
        ...(mongoose.isValidObjectId(itemId) ? [{ itemId: new mongoose.Types.ObjectId(itemId) }] : [])
      ]
    };
    const model = StockLedger || mongoose.models.StockLedger;
    let movements: any[] = [];
    if (model && typeof model.find === 'function') {
      movements = await model.find({ $and: [buildTenantFilter(req), filter] }).sort({ timestamp: -1, createdAt: -1 }).limit(50).lean();
    } else {
      movements = await mongoose.connection.collection('stockledgers').find({ $and: [buildTenantFilter(req), filter] }).sort({ timestamp: -1, createdAt: -1 }).limit(50).toArray();
    }
    res.status(200).json({ success: true, count: movements.length, data: movements });
  } catch (error) { next(error); }
};

export const getItemTransactions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const itemId = String(req.params.id || "");
    const lineFilter = {
      $or: [
        { 'items.item': itemId },
        ...(mongoose.isValidObjectId(itemId) ? [{ 'items.item': new mongoose.Types.ObjectId(itemId) }] : []),
        { 'items.itemId': itemId },
        ...(mongoose.isValidObjectId(itemId) ? [{ 'items.itemId': new mongoose.Types.ObjectId(itemId) }] : [])
      ]
    };

    const actor = await getWorkspaceActor(req, String((req as any).org?._id || ''));
    const allowed = (app: string, module: string, entity: string) => workspaceHasProduct(req, app) && Boolean(actor?.isAdmin || actor?.permissions[app]?.[module]?.[entity]?.view === true);
    const canInvoices = allowed('books', 'sales', 'invoices') || allowed('billing', 'sales', 'invoices');
    const canOrders = allowed('inventory', 'fulfillment', 'sales_orders') || allowed('inventory', 'sales', 'sales_orders');
    const canPurchases = allowed('inventory', 'procurement', 'purchase_orders') || allowed('inventory', 'purchases', 'purchase_orders') || allowed('books', 'purchases', 'purchase_orders');
    const canBills = allowed('books', 'purchases', 'bills');
    const [invoices, orders, purchaseOrders, bills] = await Promise.all([
      canInvoices ? mongoose.connection.collection('invoices').find({ $and: [buildTenantFilter(req), lineFilter] }).sort({ createdAt: -1 }).limit(10).toArray() : Promise.resolve([]),
      canOrders ? mongoose.connection.collection('salesorders').find({ $and: [buildTenantFilter(req), lineFilter] }).sort({ createdAt: -1 }).limit(10).toArray() : Promise.resolve([]),
      canPurchases ? mongoose.connection.collection('purchaseorders').find({ $and: [buildTenantFilter(req), lineFilter] }).sort({ createdAt: -1 }).limit(10).toArray() : Promise.resolve([]),
      canBills ? mongoose.connection.collection('bills').find({ $and: [buildTenantFilter(req), lineFilter] }).sort({ createdAt: -1 }).limit(10).toArray() : Promise.resolve([])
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
  } catch (error) { next(error); }
};

export const getItemActivity = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const itemId = String(req.params.id || "");
    const item = await findItemById(itemId, buildTenantFilter(req));
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    const model = StockLedger || mongoose.models.StockLedger;
    let movements: any[] = [];
    const filter = {
      $or: [
        { itemId },
        ...(mongoose.isValidObjectId(itemId) ? [{ itemId: new mongoose.Types.ObjectId(itemId) }] : [])
      ]
    };
    if (model && typeof model.find === 'function') {
      movements = await model.find({ $and: [buildTenantFilter(req), filter] }).sort({ timestamp: -1, createdAt: -1 }).limit(25).lean();
    } else {
      movements = await mongoose.connection.collection('stockledgers').find({ $and: [buildTenantFilter(req), filter] }).sort({ timestamp: -1, createdAt: -1 }).limit(25).toArray();
    }

    const activityList: any[] = [];

    // 1. Creation
    activityList.push({
      id: `act-it-create-${item._id}`,
      action: 'Item Registered',
      type: 'create',
      title: 'Item Created in Catalog',
      description: `Item "${item.name}" (SKU: ${item.sku || 'N/A'}) was registered.`,
      actorName: item.createdBy ? String(item.createdBy) : 'Not recorded',
      timestamp: item.createdAt,
      date: item.createdAt
    });

    // 2. Stock Ledger movements
    movements.forEach(m => {
      activityList.push({
        id: `act-m-${m._id}`,
        action: m.referenceDocType || 'Stock Movement',
        type: 'movement',
        title: `${m.referenceDocType} #${m.referenceDocNumber}`,
        description: `Transferred ${m.quantity} units (${m.bucketFrom} ➔ ${m.bucketTo})`,
        actorName: m.actor?.name || 'Not recorded',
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
  } catch (error) { next(error); }
};
export const previewItemHistoricalCost = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req); if (!orgId) return res.status(401).json({ success: false, message: 'Verified workspace is required' });
    res.json({ success: true, data: await previewHistoricalStockCost(orgId, String(req.params.id)) });
  } catch (error) { next(error); }
};
export const postItemHistoricalCost = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor) return res.status(401).json({ success: false, message: 'Verified workspace actor is required' });
    res.json({ success: true, data: await establishHistoricalStockCost(orgId, String(req.params.id), actor.id, req.body) });
  } catch (error) { next(error); }
};

export const previewItemTracking = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req); if (!orgId) return res.status(401).json({ success: false, message: 'Verified workspace is required' }); res.json({ success: true, data: await previewTrackingReconciliation(orgId, String(req.params.id)) }); } catch (error) { next(error); }
};
export const reconcileItemTracking = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null; if (!orgId || !actor) return res.status(401).json({ success: false, message: 'Verified workspace actor is required' }); res.json({ success: true, data: await reconcileTracking(orgId, String(req.params.id), actor.id, req.body) }); } catch (error) { next(error); }
};
