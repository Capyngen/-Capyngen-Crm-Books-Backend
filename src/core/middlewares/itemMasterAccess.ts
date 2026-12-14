import Item from '../../domains/inventory/models/Item';
import InventoryCostLayer from '../../domains/inventory/models/InventoryCostLayer';
import { scopedIdFilter } from '../utils/tenantFilter';
import type { Request, Response, NextFunction } from 'express';
import { getWorkspaceActor } from '../services/workspaceActor';
import { workspaceHasProduct } from './entitlements';

export const itemMasterAccess = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = req.baseUrl.includes('/billing') ? 'billing' : req.baseUrl.includes('/inventory') ? 'inventory' : 'books';
    if (!workspaceHasProduct(req, product)) return res.status(403).json({ success: false, message: 'This product is not active' });
    const actor = await getWorkspaceActor(req, String((req as any).org?._id || ''));
    if (!actor) return res.status(403).json({ success: false, message: 'Active workspace membership is required' });
    if ((req.path.endsWith('/cost-reconciliation') || req.path.endsWith('/tracking-reconciliation'))) {
      const permission = actor.permissions.inventory?.items?.items;
      if (!workspaceHasProduct(req, 'inventory') || (!actor.isAdmin && ((actor.permissions.apps as unknown as Record<string, unknown>)?.inventory !== true || (req.method === 'POST' ? permission?.approve !== true : permission?.view !== true))))
        return res.status(403).json({ success: false, message: 'Historical stock cost requires active Inventory and explicit item approval access' });
      return next();
    }
    const action = req.method === 'GET' ? 'view' : req.method === 'DELETE' ? 'delete' : req.method === 'POST' ? 'create' : 'edit';
    const module = product === 'billing' ? 'product_catalog' : 'items';
    const permissions = actor.permissions[product]?.[module]?.items;
    if (!actor.isAdmin && permissions?.[action] !== true && permissions?.full !== true)
      return res.status(403).json({ success: false, message: 'Missing item ' + action + ' permission' });
    // Item registration is not a stock movement or accounting adjustment.
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && !req.path.endsWith('/assemble')) {
      const input = req.body;
      if (!input || typeof input !== 'object' || Array.isArray(input)) return res.status(400).json({ success: false, message: 'An item object is required' });
      const protectedFields = new Set(['_id', 'id', 'companyId', 'orgId', 'tenantId', 'createdBy', 'createdAt', 'updatedAt', '__v', 'source']);
      const stockFields = new Set(['stock', 'stockQuantity', 'stockOnHand', 'currentStock', 'costLayers', 'warehouseStock', 'serialNumbers', 'batches']);
      for (const [key, value] of Object.entries(input)) {
        if (key.startsWith('$') || key.includes('.') || ['__proto__', 'constructor', 'prototype'].includes(key) || protectedFields.has(key))
          return res.status(400).json({ success: false, message: 'Item identity and audit fields cannot be supplied: ' + key });
        if (stockFields.has(key) && !(value === 0 || value === null || value === undefined || (Array.isArray(value) && value.length === 0)))
          return res.status(409).json({ success: false, message: 'Use receiving, stock adjustment or reconciliation to change ' + key });
      }
      if (Array.isArray(input.variants) && input.variants.some((variant: unknown) => variant && typeof variant === 'object' && 'stock' in variant && Number(variant.stock) !== 0))
        return res.status(409).json({ success: false, message: 'Variant stock requires a dedicated stock workflow' });
      if (req.method !== 'POST') {
        const item = await Item.findOne(scopedIdFilter(String(req.params.id), actor.orgId)).lean();
        if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
        const structuralChanges = ['trackingType', 'valuationMethod', 'type', 'unit'].some(key => input[key] !== undefined && input[key] !== (item as any)[key]);
        if (structuralChanges && (Number(item.stock || item.stockOnHand || 0) !== 0 || await InventoryCostLayer.exists({ orgId: actor.orgId, itemId: item._id })))
          return res.status(409).json({ success: false, message: 'Reconcile existing stock and cost history before changing item tracking, valuation, type or unit' });
      }
      const inventoryFields = ['trackingType', 'valuationMethod', 'reorderPoint', 'safetyStock', 'leadTimeDays', 'defaultWarehouseId', 'defaultBin', 'minimumStock', 'bom', 'variants'];
      const accountingFields = ['salesAccount', 'purchaseAccount', 'inventoryAccount'];
      for (const [owner, fields] of [['inventory', inventoryFields], ['books', accountingFields]] as const) {
        const ownsFields = fields.some(key => input[key] !== undefined);
        const ownerPermission = actor.permissions[owner]?.items?.items;
        const apps = actor.permissions.apps as unknown as Record<string, unknown> | undefined;
        const ownerAppAllowed = actor.isAdmin || apps?.[owner] === true || (owner === 'books' && apps?.accounts === true);
        if (ownsFields && (!ownerAppAllowed || !workspaceHasProduct(req, owner) || (!actor.isAdmin && ownerPermission?.[action] !== true && ownerPermission?.full !== true)))
          return res.status(403).json({ success: false, message: 'Changing these item fields requires active ' + owner + ' item ' + action + ' access' });
      }
      for (const key of stockFields) delete input[key];
    }
    if (req.path.endsWith('/assemble')) {
      const permissions = actor.permissions.inventory?.items?.bom_kits;
      const apps = actor.permissions.apps as unknown as Record<string, unknown> | undefined;
      if (!workspaceHasProduct(req, 'inventory') || (!actor.isAdmin && (apps?.inventory !== true || (permissions?.create !== true && permissions?.edit !== true && permissions?.full !== true))))
        return res.status(403).json({ success: false, message: 'Assembly requires active Inventory and explicit BOM permission' });
    }
    return next();
  } catch (error) { next(error); }
};
