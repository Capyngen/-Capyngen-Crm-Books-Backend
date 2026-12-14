import { customerCreditAccess } from './customerCreditActions';
import { saveCustomerCredit } from '../services/CustomerCreditDocument';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { customerCreditAvailable } from '../services/CustomerCreditSettlement';
import { Request, Response, NextFunction } from 'express';
import CreditNote from '../models/CreditNote';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';

export const createCreditNote = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await customerCreditAccess(req, 'create');
    const context = await ApprovalWorkflowService.resolveUserContext(req);
    const credit = await saveCustomerCredit(orgId, undefined, req.body || {}, { ...context, userId: String(context.userId || '') });
    res.status(201).json({ success: true, data: await credit.populate(['customer', 'items.item']) });
  } catch (error) { next(error); }
};

export const getCreditNotes = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await customerCreditAccess(req, 'view');
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const filter = buildTenantFilter(orgId);
    const creditNotes = await CreditNote.find(filter)
      .populate('customer')
      .populate('items.item')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: creditNotes.map(credit => ({ ...credit.toObject(), remainingCredits: credit.status === 'Void' ? 0 : customerCreditAvailable(credit) / 100 })) });
  } catch (error) {
    next(error);
  }
};

export const getCreditNoteById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await customerCreditAccess(req, 'view');
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const filter: any = { _id: req.params.id };
    if (orgId) {
      filter.$or = [{ companyId: orgId }, { orgId }];
    }
    const creditNote = await CreditNote.findOne(filter)
      .populate('customer')
      .populate('items.item');
      
    if (!creditNote) {
      return res.status(404).json({ success: false, message: 'Credit Note not found' });
    }
    const actor = await getWorkspaceActor(req, orgId);
    const app = /\/api\/v1\/(books|inventory|billing)\b/.exec(req.baseUrl)?.[1] || 'books';
    const permissions = actor?.permissions[app];
    const can = (action: string) => Boolean(actor?.isAdmin || permissions?.sales?.credit_notes?.[action] || permissions?.invoicing?.credit_notes?.[action]);
    res.status(200).json({ success: true, data: { ...creditNote.toObject(), remainingCredits: creditNote.status === 'Void' ? 0 : customerCreditAvailable(creditNote) / 100,
      capabilities: { settle: can('edit'), reverse: can('delete'), edit: can('edit') } } });
  } catch (error) {
    next(error);
  }
};

export const updateCreditNote = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await customerCreditAccess(req, 'edit');
    const context = await ApprovalWorkflowService.resolveUserContext(req);
    const credit = await saveCustomerCredit(orgId, String(req.params.id), req.body || {}, { ...context, userId: String(context.userId || '') });
    res.json({ success: true, data: await credit.populate(['customer', 'items.item']) });
  } catch (error) { next(error); }
};

export const deleteCreditNote = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await customerCreditAccess(req, 'delete');
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const existing = await CreditNote.findOne(scopedIdFilter(String(req.params.id), orgId));
    if (existing && (existing.status !== 'Draft' || existing.approvalStatus === 'Pending')) return res.status(409).json({ success: false, message: 'Keep posted or pending credits in accounting history' });
    const creditNote = await CreditNote.findOneAndDelete({ ...scopedIdFilter(String(req.params.id), orgId), status: 'Draft', approvalStatus: { $ne: 'Pending' } });
    if (!creditNote) {
      return res.status(404).json({ success: false, message: 'Credit Note not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    next(error);
  }
};
