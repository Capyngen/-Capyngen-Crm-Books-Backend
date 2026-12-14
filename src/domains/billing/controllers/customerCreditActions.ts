import type { Request, Response, NextFunction } from 'express';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { allocateCustomerCredit, unapplyCustomerCredit, refundCustomerCredit, reverseCustomerCredit, reverseCustomerRefund } from '../services/CustomerCreditSettlement';

export async function customerCreditAccess(req: Request, action: string) {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Authenticated workspace is required'), { statusCode: 401 });
  const actor = await getWorkspaceActor(req, orgId);
  const app = /\/api\/v1\/(books|inventory|billing)\b/.exec(req.baseUrl)?.[1] || 'books';
  const permissions = actor?.permissions[app];
  const allowed = actor?.isAdmin || permissions?.sales?.credit_notes?.[action] === true || permissions?.invoicing?.credit_notes?.[action] === true;
  if (!actor || !allowed) throw Object.assign(new Error('Credit note ' + action + ' permission is required'), { statusCode: 403 });
  return { orgId, actor: actor.id };
}

export const customerCreditAction = (action: 'apply' | 'unapply' | 'refund' | 'reverse' | 'reverse-refund') =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { orgId, actor } = await customerCreditAccess(req, action.startsWith('reverse') ? 'delete' : 'edit');
      const id = String(req.params.id);
      const result = action === 'apply' ? await allocateCustomerCredit(orgId, id, req.body.allocations, req.body.requestId) :
        action === 'unapply' ? await unapplyCustomerCredit(orgId, id, String(req.body.invoiceId || '')) :
        action === 'refund' ? await refundCustomerCredit(orgId, id, req.body, actor) :
        action === 'reverse-refund' ? await reverseCustomerRefund(orgId, id, String(req.params.requestId), String(req.body.reason || ''), actor) :
        await reverseCustomerCredit(orgId, id, String(req.body.reason || ''), actor);
      res.json({ success: true, data: result });
    } catch (error) { next(error); }
  };

export const customerCreditOptions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await customerCreditAccess(req, 'edit');
    const { default: CreditNote } = await import('../models/CreditNote');
    const { default: Invoice } = await import('../models/Invoice');
    const { scopedIdFilter, buildTenantFilter } = await import('../../../core/utils/tenantFilter');
    const { manualReceiptDepositOptions } = await import('../services/ManualCustomerReceiptService');
    const credit = await CreditNote.findOne(scopedIdFilter(String(req.params.id), orgId));
    if (!credit) return res.status(404).json({ message: 'Credit note not found' });
    const invoices = await Invoice.find({ ...buildTenantFilter(orgId), customer: credit.customer, status: { $in: ['Open', 'Sent', 'Viewed', 'PartiallyPaid', 'Overdue'] },
      approvalStatus: 'Approved', invoiceType: { $ne: 'Proforma' }, balanceDue: { $gt: 0 } }).select('invoiceNumber balanceDue currency').sort({ invoiceDate: 1, _id: 1 }).lean();
    const { ChartOfAccount } = await import('../../books/models/ChartOfAccount');
    const accounts = await ChartOfAccount.find({ orgId, status: 'Active', accountType: { $in: ['Bank', 'Cash', 'Bank Account', 'Cash Account', 'Cash and Bank'] } }).select('accountName currency').lean();
    res.json({ success: true, data: { invoices, accounts: accounts.map(row => ({ value: String(row._id), label: row.accountName + ' / ' + (row.currency || credit.get('baseCurrency') || ''), currency: row.currency })) } });
  } catch (error) { next(error); }
};
