import { reverseInventoryAdjustment } from '../services/InventoryAdjustmentReversal';
import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import { workspaceHasProduct } from '../../../core/middlewares/entitlements';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { lockAccountingState } from '../../books/services/accountingState';
import { priceAdjustmentLines } from '../services/InventoryAdjustmentService';
import LedgerEntry from '../../books/models/LedgerEntry';
import OrganizationSettings from '../../books/models/OrganizationSettings';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { Request, Response, NextFunction } from 'express';
import InventoryAdjustment from '../models/InventoryAdjustment';
import { postInventoryAdjustment } from '../services/InventoryAdjustmentService';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { PostingEngine } from '../../books/services/PostingEngine';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';

// @desc    Create new inventory adjustment
// @route   POST /api/v1/books/inventory-adjustments
export const createAdjustment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const context = await ApprovalWorkflowService.resolveUserContext(req);
    const orgId = String(context.orgId || ''), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!actor) return res.status(401).json({ success: false, message: 'Verified workspace actor is required' });
    const input = req.body || {}, requested = input.status || 'Draft';
    if (!['Draft', 'Adjusted'].includes(requested) || typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200 || typeof input.reason !== 'string' || !input.reason.trim()) return res.status(400).json({ success: false, message: 'Enter a reason, stable request ID and draft/submit status' });
    const fingerprint = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const adjustment = await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const previous = await InventoryAdjustment.findOne({ orgId, requestId: input.requestId }).session(session);
      if (previous) { if (previous.get('requestFingerprint') !== fingerprint) throw Object.assign(new Error('Adjustment request ID belongs to different details'), { statusCode: 409 }); return previous; }
      const priced = await priceAdjustmentLines(orgId, { ...input, mode: input.mode || 'quantity' }, session, requested === 'Draft');
      const policy = requested === 'Adjusted' ? await ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'inventory_adjustments', priced.totalValue, { ...context.user, isAdmin: actor.isAdmin }, context.userRole) : { requiresApproval: false };
      const id = new mongoose.Types.ObjectId();
      const doc = await new InventoryAdjustment({ _id: id, orgId, companyId: orgId, requestId: input.requestId, requestFingerprint: fingerprint,
        referenceNumber: input.referenceNumber || 'ADJ-' + String(id).slice(-12).toUpperCase(), date: input.date || new Date(), mode: input.mode || 'quantity',
        warehouseId: input.warehouseId, reason: input.reason.trim(), description: input.description, account: input.account || 'Stock count discrepancy',
        items: priced.items, totalValue: priced.totalValue, createdBy: actor.id, booksPostingEnabled: workspaceHasProduct(req, 'books'), status: 'Draft', approvalStatus: policy.requiresApproval ? 'Pending' : 'Draft' }).save({ session });
      if (policy.requiresApproval) await ApprovalWorkflowService.submitForApproval({ orgId, module: 'inventory_adjustments', documentId: String(doc._id), documentNumber: doc.referenceNumber,
        amount: priced.totalValue, customerOrVendorName: 'Stock Adjustment', requestedBy: actor.id, requestedByName: actor.name, creatorRoleId: context.roleId }, session);
      else if (requested === 'Adjusted') return postInventoryAdjustment(orgId, String(doc._id), { userId: actor.id, name: actor.name, role: actor.role }, { session, booksEnabled: workspaceHasProduct(req, 'books') });
      return doc;
    });
    res.status(201).json({ success: true, data: adjustment });
  } catch (error) { next(error); }
};

// @desc    Get all adjustments
// @route   GET /api/v1/books/inventory-adjustments
export const getAdjustments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = buildTenantFilter(req);
    const adjustments = await InventoryAdjustment.find(filter)
      .populate('items.item')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: adjustments.length, data: adjustments });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single adjustment
// @route   GET /api/v1/books/inventory-adjustments/:id
export const getAdjustmentById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = scopedIdFilter(String(req.params.id), req);
    const adjustment = await InventoryAdjustment.findOne(filter)
      .populate('items.item');
    if (!adjustment) {
      return res.status(404).json({ success: false, message: 'Adjustment not found' });
    }
    const orgId = String(adjustment.orgId || adjustment.companyId);
    const [posting, settings, accounts] = await Promise.all([
      LedgerEntry.findOne({ orgId, transactionId: String(adjustment._id), status: 'Posted' }).lean(),
      OrganizationSettings.findOne({ orgId }).select('baseCurrency').lean(),
      ChartOfAccount.find({ orgId }).select('accountName accountCode').lean()
    ]);
    const accountById = new Map(accounts.map(account => [String(account._id), account]));
    res.status(200).json({ success: true, data: { ...adjustment.toObject(), currency: posting?.currency || settings?.baseCurrency,
      posting: posting ? { id: posting._id, date: posting.date, status: posting.status, currency: posting.currency,
        lines: posting.lines.map(line => ({ accountId: line.accountId, accountName: accountById.get(String(line.accountId))?.accountName || String(line.accountId),
          debit: line.debit, credit: line.credit })) } : null
    } });
  } catch (error) {
    next(error);
  }
};

// @desc    Update adjustment
// @route   PUT /api/v1/books/inventory-adjustments/:id
export const updateAdjustment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = scopedIdFilter(String(req.params.id), req);
    const editable = { ...filter, status: 'Draft', approvalStatus: 'Draft' };
    const existing = await InventoryAdjustment.findOne(editable);
    if (!existing) return res.status(409).json({ success: false, message: 'Only an unsubmitted draft can be edited' });
    const allowed = ['mode', 'referenceNumber', 'date', 'reason', 'description', 'account', 'warehouseId', 'items'];
    const updates = Object.fromEntries(allowed.filter(key => req.body[key] !== undefined).map(key => [key, req.body[key]]));
    const priced = await priceAdjustmentLines(String(existing.orgId || existing.companyId), { ...existing.toObject(), ...updates }, undefined, true);
    const adjustment = await InventoryAdjustment.findOneAndUpdate({ ...editable, revision: existing.get('revision') || 0 }, { $set: { ...updates, ...priced }, $inc: { revision: 1 } }, { returnDocument: 'after', runValidators: true });
    if (!adjustment) {
      const existing = await InventoryAdjustment.exists(filter);
      return res.status(existing ? 409 : 404).json({
        success: false, message: existing ? 'Only draft adjustments can be edited' : 'Adjustment not found'
      });
    }
    res.status(200).json({ success: true, data: adjustment });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete adjustment
// @route   DELETE /api/v1/books/inventory-adjustments/:id
export const deleteAdjustment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = scopedIdFilter(String(req.params.id), req);
    const doc = await InventoryAdjustment.findOneAndDelete({ ...filter, status: 'Draft', approvalStatus: 'Draft' });
    if (!doc) {
      const existing = await InventoryAdjustment.exists(filter);
      return res.status(existing ? 409 : 404).json({
        success: false, message: existing ? 'Only draft adjustments can be deleted' : 'Adjustment not found'
      });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    next(error);
  }
};

export const submitAdjustment = async (req: Request, res: Response, next: NextFunction) => {
  try { const context = await ApprovalWorkflowService.resolveUserContext(req), orgId = String(context.orgId || ''), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!actor) return res.status(401).json({ success: false, message: 'Verified actor is required' });
    const doc = await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const adjustment = await InventoryAdjustment.findOne(scopedIdFilter(String(req.params.id), orgId)).session(session);
      if (!adjustment || adjustment.status !== 'Draft' || adjustment.approvalStatus === 'Pending') throw Object.assign(new Error('Select an unsubmitted adjustment draft'), { statusCode: 409 });
      const priced = await priceAdjustmentLines(orgId, adjustment.toObject(), session);
      adjustment.set(priced);
      const policy = await ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'inventory_adjustments', priced.totalValue, { ...context.user, isAdmin: actor.isAdmin }, context.userRole);
      if (!policy.requiresApproval) { await adjustment.save({ session }); return postInventoryAdjustment(orgId, String(adjustment._id), { userId: actor.id, name: actor.name, role: actor.role }, { session, booksEnabled: workspaceHasProduct(req, 'books') }); }
      adjustment.approvalStatus = 'Pending'; await adjustment.save({ session });
      await ApprovalWorkflowService.submitForApproval({ orgId, module: 'inventory_adjustments', documentId: String(adjustment._id), documentNumber: adjustment.referenceNumber, amount: priced.totalValue,
        requestedBy: actor.id, requestedByName: actor.name, creatorRoleId: context.roleId }, session); return adjustment;
    }); res.json({ success: true, data: doc });
  } catch (error) { next(error); }
};
export const getAdjustmentOptions = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = String((req as any).org?._id || '');
    const accounts = workspaceHasProduct(req, 'books') ? await ChartOfAccount.find({ orgId, status: 'Active', accountType: { $in: ['Expense', 'Cost of Goods Sold', 'Equity'] } }).select('accountName accountType').lean() : [];
    res.json({ success: true, data: { booksActive: workspaceHasProduct(req, 'books'), accounts } });
  } catch (error) { next(error); }
};

export const reverseAdjustment = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = String((req as any).org?._id || ''), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!actor) return res.status(401).json({ success: false, message: 'Verified actor is required' });
    res.json({ success: true, data: await reverseInventoryAdjustment(orgId, String(req.params.id), { userId: actor.id, name: actor.name, role: actor.role }, req.body.reason, workspaceHasProduct(req, 'books')) });
  } catch (error) { next(error); }
};
