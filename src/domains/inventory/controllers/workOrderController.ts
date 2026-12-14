import { sourceOptionQuery } from '../services/SourceOptionQuery';
import { reverseProduction } from '../services/ProductionReversalService';
import InventoryChargeSource from '../models/InventoryChargeSource';
import mongoose from 'mongoose';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { lockAccountingState } from '../../books/services/accountingState';
import { Request, Response, NextFunction } from 'express';
import WorkOrder from '../models/WorkOrder';
import Item from '../models/Item';
import { InventoryBOMService } from '../services/InventoryBOMService';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { LedgerService } from '../../books/services/ledgerService';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

export const getWorkOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const docs = await WorkOrder.find(buildTenantFilter(orgId))
      .populate('itemId', 'name sku unit purchaseRate salesRate')
      .populate('routingId', 'name')
      .populate('targetWarehouseId', 'name code')
      .populate('sourceWarehouseId', 'name code')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (error) { next(error); }
};

export const getWorkOrderById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await WorkOrder.findOne(scopedIdFilter(String(req.params.id), orgId))
      .populate('itemId', 'name sku unit purchaseRate salesRate bom')
      .populate('routingId', 'name operations')
      .populate('targetWarehouseId', 'name code')
      .populate('sourceWarehouseId', 'name code');
    if (!doc) return res.status(404).json({ success: false, message: 'Work Order not found' });
    res.status(200).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const createWorkOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });

    const id = new mongoose.Types.ObjectId();
    const workOrderNumber = req.body.workOrderNumber || 'WO-' + String(id).slice(-12).toUpperCase();
    if (!await Item.exists(scopedIdFilter(String(req.body.itemId), orgId))) return res.status(404).json({ success: false, message: 'Finished item not found in this workspace' });
    const allowed = ['itemId', 'quantity', 'routingId', 'salesOrderId', 'targetWarehouseId', 'sourceWarehouseId', 'sourceBin', 'targetBin', 'productionTracking', 'scrapQuantity', 'startDate', 'endDate', 'notes'];
    const payload = { ...Object.fromEntries(allowed.filter(key => req.body[key] !== undefined).map(key => [key, req.body[key]])),
      _id: id, workOrderNumber, status: 'Planned', orgId, companyId: orgId };
    const doc = await WorkOrder.create(payload);
    res.status(201).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const updateWorkOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const allowed = ['itemId', 'quantity', 'routingId', 'targetWarehouseId', 'sourceWarehouseId', 'sourceBin', 'targetBin', 'productionTracking', 'scrapQuantity', 'startDate', 'endDate', 'notes'];
    if (req.body.status && !['Planned', 'In Progress', 'Cancelled'].includes(req.body.status)) return res.status(409).json({ success: false, message: 'Complete production through its atomic completion action' });
    const changes = Object.fromEntries(allowed.filter(key => req.body[key] !== undefined).map(key => [key, req.body[key]]));
    if (req.body.status) changes.status = req.body.status;
    if (changes.itemId && !await Item.exists(scopedIdFilter(String(changes.itemId), orgId))) return res.status(404).json({ success: false, message: 'Finished item not found in this workspace' });
    const doc = await WorkOrder.findOneAndUpdate({ ...scopedIdFilter(String(req.params.id), orgId), status: { $in: ['Planned', 'In Progress'] }, assemblyId: { $exists: false } },
      { $set: changes }, { returnDocument: 'after', runValidators: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Work Order not found' });
    res.status(200).json({ success: true, data: doc });
  } catch (error) { next(error); }
};

export const deleteWorkOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const doc = await WorkOrder.findOneAndDelete({ ...scopedIdFilter(String(req.params.id), orgId), status: 'Planned', assemblyId: { $exists: false } });
    if (!doc) return res.status(404).json({ success: false, message: 'Work Order not found' });
    res.status(200).json({ success: true, data: {} });
  } catch (error) { next(error); }
};

// @desc    Complete work order: consumes raw materials (BOM), produces finished goods, and posts balanced manufacturing costing to General Ledger
// @route   POST /api/v1/books/inventory/work-orders/:id/complete
export const completeWorkOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor) return res.status(401).json({ success: false, message: 'Verified workspace actor is required' });
    const result = await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const order = await WorkOrder.findOne(scopedIdFilter(String(req.params.id), orgId)).session(session);
      if (!order) throw Object.assign(new Error('Work order not found'), { statusCode: 404 });
      if (order.status === 'Completed') return order;
      if (!['Planned', 'In Progress'].includes(order.status)) throw Object.assign(new Error('Only active production can complete'), { statusCode: 409 });
      const assembly = await InventoryBOMService.assembleKit(order.itemId, order.quantity, {
        orgId, requestId: 'work-order:' + String(order._id), referenceDocNumber: order.workOrderNumber, scrapQuantity: order.scrapQuantity,
        sourceWarehouseId: String(order.sourceWarehouseId || ''), targetWarehouseId: String(order.targetWarehouseId || ''),
        sourceBin: order.get('sourceBin'), targetBin: order.get('targetBin'),
        overheads: order.get('productionTracking')?.overheads, componentPicks: order.get('productionTracking')?.componentPicks, outputSerialNumbers: order.get('productionTracking')?.outputSerialNumbers, outputBatch: order.get('productionTracking')?.outputBatch, actor: { userId: actor.id, name: actor.name, role: actor.role }, session,
      });
      if (workspaceHasProduct(req, 'books') && !assembly.laborOverheadValueMinor && assembly.materialValueMinor) {
        const account = async (name: string, type: string) => {
          const matches = await ChartOfAccount.find({ orgId, status: 'Active', $or: [{ systemAccountType: name }, { accountName: name, accountType: type }] }).session(session);
          if (matches.length > 1) throw new Error('Reconcile ambiguous production account mapping: ' + name);
          if (matches[0]) return String(matches[0]._id);
          const created = await new ChartOfAccount({ orgId, accountName: name, accountType: type, systemAccountType: name, isSystemAccount: true }).save({ session }); return String(created._id);
        };
        const inventory = await account('Inventory Asset', 'Stock Asset');
        const lines = [{ accountId: inventory, credit: assembly.materialValueMinor / 100 }, { accountId: inventory, debit: assembly.finishedValueMinor / 100 }];
        if (assembly.scrapValueMinor) lines.push({ accountId: await account('Manufacturing Scrap Expense', 'Expense'), debit: assembly.scrapValueMinor / 100 });
        await LedgerService.postTransaction(orgId, String(order._id), 'ManufacturingAssembly', new Date(), lines, { session });
        await mongoose.connection.collection('inventoryassemblies').updateOne({ _id: assembly._id, orgId }, { $set: { accountingStatus: 'Posted', workOrderId: String(order._id) } }, { session });
        order.set('accountingStatus', 'Posted');
      } else order.set('accountingStatus', assembly.laborOverheadValueMinor ? 'Pending actual charge bill reconciliation' : workspaceHasProduct(req, 'books') ? 'Zero carrying value' : 'Pending');
      order.set('assemblyId', String(assembly._id));
      order.set('productionCost', { materialValueMinor: assembly.materialValueMinor, finishedValueMinor: assembly.finishedValueMinor, scrapValueMinor: assembly.scrapValueMinor });
      order.status = 'Completed'; order.completedAt = new Date(); return order.save({ session });
    });
    res.json({ success: true, data: result, message: 'Production saved with actual material carrying costs. Accounting status is recorded on the work order.' });
  } catch (error) { next(error); }
};

// @desc    Explode Multi-Level Bill of Materials (BOM) hierarchy
// @route   GET /api/v1/books/inventory/work-orders/bom-explosion/:itemId
export const getBOMExplosion = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { itemId } = req.params;
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Verified workspace is required' });
    const item = await Item.findOne(scopedIdFilter(String(itemId), orgId));
    if (!item) return res.status(404).json({ message: 'Item not found' });

    let visitedNodes = 0;
    const explode = async (targetItem: any, currentLevel = 1, ancestors = new Set<string>()): Promise<any> => {
      const key = String(targetItem._id);
      if (ancestors.has(key) || currentLevel > 25 || ++visitedNodes > 1000) throw new Error('Reconcile cyclic or excessively deep BOM structure');
      const path = new Set(ancestors); path.add(key);
      if (!targetItem.bom || targetItem.bom.length === 0) {
        return {
          itemId: targetItem._id,
          name: targetItem.name,
          sku: targetItem.sku,
          level: currentLevel,
          isLeaf: true,
          unitCost: targetItem.purchaseRate || 0,
          stockOnHand: targetItem.stock || 0,
          children: []
        };
      }

      const children = await Promise.all(
        targetItem.bom.map(async (b: any) => {
          const comp = await Item.findOne(scopedIdFilter(String(b.itemId), orgId));
          if (!comp) {
            return {
              itemId: b.itemId,
              name: b.itemName || 'Unknown Component',
              level: currentLevel + 1,
              quantity: b.quantity,
              unitCost: b.unitCost || 0,
              wastagePercent: b.wastagePercent || 0,
              children: []
            };
          }
          const subTree = await explode(comp, currentLevel + 1, path);
          return {
            ...subTree,
            quantityRequired: b.quantity,
            wastagePercent: b.wastagePercent || 0,
            extendedCost: Math.round((b.quantity * (comp.purchaseRate || b.unitCost || 0)) * 100) / 100
          };
        })
      );

      const totalBOMCost = children.reduce((s: number, c: any) => s + (c.extendedCost || 0), 0);

      return {
        itemId: targetItem._id,
        name: targetItem.name,
        sku: targetItem.sku,
        level: currentLevel,
        isLeaf: false,
        totalBOMCost: Math.round(totalBOMCost * 100) / 100,
        stockOnHand: targetItem.stock || 0,
        children
      };
    };

    const tree = await explode(item, 1);
    res.json(tree);
  } catch (error) { next(error); }
};

export const getProductionChargeOptions = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req); if (!orgId) return res.status(401).json({ success: false, message: 'Verified workspace is required' });
    const query = sourceOptionQuery(req.query);
    const rows = await InventoryChargeSource.find({ orgId, status: 'Active', ...query.filter(['reference', 'evidenceReference']) }).select('reference currency amountMinor evidenceReference').sort({ date: -1, _id: -1 }).skip(query.skip).limit(101).lean();
    res.json({ success: true, data: rows.slice(0, 100), pagination: { page: query.page, hasMore: rows.length > 100 } });
  } catch (error) { next(error); }
};

export const reverseWorkOrder = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor) return res.status(401).json({ success: false, message: 'Verified actor is required' });
    res.json({ success: true, data: await reverseProduction(orgId, String(req.params.id), { userId: actor.id, name: actor.name, role: actor.role }, req.body.reason, workspaceHasProduct(req, 'books')) });
  } catch (error) { next(error); }
};
