import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import PaymentReceived from '../models/PaymentReceived';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { CurrencyService } from '../../books/services/currencyService';
import { TransactionLockError } from '../../books/services/transactionLockService';
import { manualReceiptDepositOptions, manualReceiptError, recordManualReceipt, reverseManualReceipt, updateManualReceiptMetadata } from '../services/ManualCustomerReceiptService';

function receiptContext(req: Request) {
  const orgId = resolveStrictOrgId(req);
  const user = (req as any).user;
  if (!orgId || !user?._id) throw manualReceiptError('Authenticated workspace is required', 401);
  return { orgId, actor: String(user._id) };
}

async function paymentCapabilities(req: Request, orgId: string) {
  const actor = await getWorkspaceActor(req, orgId);
  const app = /\/api\/v1\/(books|inventory|billing)\b/.exec(req.baseUrl)?.[1] || 'books';
  const permissions = actor?.permissions[app];
  const scopes = [permissions?.sales?.payments_received, permissions?.payments?.payments_received,
    permissions?.fulfillment?.payments_received];
  const can = (action: string) => Boolean(actor?.isAdmin || scopes.some(scope => scope?.[action] === true));
  return { view: can('view'), create: can('create'), edit: can('edit'), reverse: can('approve') || can('delete') };
}

function receiptId(req: Request) {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) throw manualReceiptError('Payment receipt not found', 404);
  return id;
}

function reportReceiptError(error: unknown, next: NextFunction) {
  next(error instanceof TransactionLockError ? Object.assign(error, { statusCode: 409 }) : error);
}

export const createPaymentReceived = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = receiptContext(req);
    if (!(await paymentCapabilities(req, orgId)).create) throw manualReceiptError('Payment create permission is required', 403);
    const { payment, newRecord } = await recordManualReceipt(orgId, actor, req.body || {});
    const populated = await payment.populate(['customer', 'invoices.invoice']);
    if (newRecord) try {
      const { eventBus, EVENTS } = await import('../../../core/events/eventBus');
      await eventBus.emitAsync(EVENTS.PAYMENT_RECEIVED_CREATED, { payment: populated, companyId: orgId });
    } catch {}
    res.status(201).json({ success: true, data: populated });
  } catch (error) { reportReceiptError(error, next); }
};

export const getPaymentDepositAccounts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = receiptContext(req);
    if (!(await paymentCapabilities(req, orgId)).create) throw manualReceiptError('Payment create permission is required', 403);
    res.json({ success: true, data: { accounts: await manualReceiptDepositOptions(orgId), baseCurrency: await CurrencyService.getBaseCurrency(orgId) } });
  } catch (error) { reportReceiptError(error, next); }
};

export const getPaymentsReceived = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = receiptContext(req);
    if (!(await paymentCapabilities(req, orgId)).view) throw manualReceiptError('Payment view permission is required', 403);
    const tenantFilter = buildTenantFilter(req);
    const payments = await PaymentReceived.find(tenantFilter)
      .populate('customer')
      .populate('invoices.invoice')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: payments });
  } catch (error) {
    next(error);
  }
};

export const getPaymentReceivedById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = receiptContext(req);
    const capabilities = await paymentCapabilities(req, orgId);
    if (!capabilities.view) throw manualReceiptError('Payment view permission is required', 403);
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const payment = await PaymentReceived.findOne(filter)
      .populate('customer')
      .populate('invoices.invoice');
      
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment Receipt not found' });
    }
    res.status(200).json({ success: true, data: { ...payment.toObject(), capabilities } });
  } catch (error) {
    next(error);
  }
};

export const updatePaymentReceived = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = receiptContext(req);
    if (!(await paymentCapabilities(req, orgId)).edit) throw manualReceiptError('Payment edit permission is required', 403);
    const payment = await updateManualReceiptMetadata(orgId, receiptId(req), req.body || {});
    res.json({ success: true, data: await payment.populate(['customer', 'invoices.invoice']) });
  } catch (error) { reportReceiptError(error, next); }
};

export const deletePaymentReceived = async (_req: Request, _res: Response, next: NextFunction) => {
  next(manualReceiptError('Reverse the posted receipt to restore its invoice balance and ledger entries'));
};

export const reversePaymentReceived = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = receiptContext(req);
    if (!(await paymentCapabilities(req, orgId)).reverse) throw manualReceiptError('Payment reversal permission is required', 403);
    const payment = await reverseManualReceipt(orgId, receiptId(req), actor, req.body?.reason);
    res.json({ success: true, data: payment });
  } catch (error) { reportReceiptError(error, next); }
};

import { PaymentAllocationService } from '../services/PaymentAllocationService';

export const autoAllocateCreditNote = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = receiptContext(req);
    const { customerCreditAccess } = await import('./customerCreditActions');
    await customerCreditAccess(req, 'edit');
    const result = await PaymentAllocationService.autoAllocateCreditNote(orgId, String(req.params.creditNoteId));
    res.status(200).json({ success: true, data: result });
  } catch (error) { reportReceiptError(error, next); }
};

export const processGatewayPayment = async (_req: Request, res: Response) => {
  res.status(410).json({ success: false, message: 'Online gateway collection is unavailable. Record the manual bank or cash receipt.' });
};
