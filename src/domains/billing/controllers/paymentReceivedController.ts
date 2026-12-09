import { requestContext } from '../../../context';
import { Request, Response, NextFunction } from 'express';
import PaymentReceived from '../models/PaymentReceived';
import Invoice from '../models/Invoice';
import { PostingEngine } from '../../books/services/PostingEngine';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { buildTenantFilter } from '../../../core/utils/tenantFilter';
import { WebhookDispatcherService } from '../services/WebhookDispatcherService';

export const createPaymentReceived = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userId } = await ApprovalWorkflowService.resolveUserContext(req);

    let paymentNumber = req.body.paymentNumber;
    if (!paymentNumber) {
      const count = await PaymentReceived.countDocuments({ $or: [{ orgId }, { companyId: orgId }] });
      paymentNumber = `PR-${String(count + 1).padStart(5, '0')}`;
    }

    const customer = req.body.customer || req.body.customerId;
    const invoices = (req.body.invoices || []).map((inv: any) => ({
      invoice: inv.invoice || inv.invoiceId,
      amountApplied: Number(inv.amountApplied ?? inv.amount ?? 0)
    }));

    const totalAmount = Number(req.body.amount || 0);
    const totalApplied = invoices.reduce((s: number, it: any) => s + Number(it.amountApplied || 0), 0);
    const amountUsed = Math.min(totalAmount, totalApplied);
    const unusedAmount = Math.max(0, Math.round((totalAmount - amountUsed) * 100) / 100);
    const computedStatus: 'Unused' | 'Partially Used' | 'Closed' =
      amountUsed <= 0 ? 'Unused' : unusedAmount === 0 ? 'Closed' : 'Partially Used';

    const payment = await PaymentReceived.create({
      ...req.body,
      customer,
      invoices,
      amountUsed,
      unusedAmount,
      amountInExcess: unusedAmount,
      status: computedStatus,
      paymentNumber,
      companyId: orgId,
      orgId,
      createdBy: userId
    });

    // 1. General Ledger Double-Entry Posting
    try {
      await PostingEngine.handleEvent('PAYMENT_RECEIVED', {
        paymentId: payment._id.toString(),
        companyId: orgId,
        customerId: payment.customer?.toString(),
        amount: payment.amount,
        paymentMode: payment.paymentMode,
        depositToAccountId: payment.depositTo
      });
    } catch (glErr) {
      console.error('Failed to post payment received to GL:', glErr);
    }

    // 2. Realize Invoice Balances & Status transitions (scoped by org)
    if (payment.invoices && Array.isArray(payment.invoices)) {
      const tenantScope = buildTenantFilter(orgId);
      for (const invEntry of payment.invoices) {
        const invId = (invEntry as any).invoice || (invEntry as any).invoiceId;
        const amountPaid = Number((invEntry as any).amountApplied || (invEntry as any).amount || 0);
        if (invId && amountPaid > 0) {
          const inv = await Invoice.findOne({ _id: invId, ...tenantScope });
          if (inv) {
            const currentBal = inv.balanceDue ?? inv.total;
            const newBal = Math.max(0, currentBal - amountPaid);
            inv.balanceDue = newBal;
            (inv as any).amountPaid = Number((inv as any).amountPaid || 0) + amountPaid;
            if (newBal === 0) {
              inv.status = 'Paid';
            } else {
              inv.status = 'PartiallyPaid';
            }
            await inv.save();

            if (newBal === 0) {
              WebhookDispatcherService.dispatchBillingEvent(orgId, 'invoice.paid', {
                crmClientId: (inv as any).crmClientId,
                crmDealId: (inv as any).crmDealId,
                customerId: inv.customer?.toString(),
                invoiceNumber: inv.invoiceNumber,
                number: inv.invoiceNumber,
                total: inv.total,
                amount: amountPaid,
                currency: (inv as any).currency || 'INR',
                status: 'Paid'
              }, { domain: 'billing', entityId: inv._id.toString() }).catch(() => {});
            }
          }
        }
      }
    }

    const populated = await PaymentReceived.findById(payment._id).populate('customer').populate('invoices.invoice');

    try {
      await import('../../../core/events/eventBus').then(m => m.eventBus.emitAsync(m.EVENTS.PAYMENT_RECEIVED_CREATED, { payment: populated, companyId: orgId }));
    } catch (e) {}

    res.status(201).json({ success: true, data: populated || payment });
  } catch (error) {
    next(error);
  }
};

export const getPaymentsReceived = async (req: Request, res: Response, next: NextFunction) => {
  try {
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
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const payment = await PaymentReceived.findOne(filter)
      .populate('customer')
      .populate('invoices.invoice');
      
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment Receipt not found' });
    }
    res.status(200).json({ success: true, data: payment });
  } catch (error) {
    next(error);
  }
};

export const updatePaymentReceived = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const payment = await PaymentReceived.findOneAndUpdate(filter, req.body, {
      new: true,
      runValidators: true
    }).populate('customer').populate('invoices.invoice');

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment Receipt not found' });
    }

    res.status(200).json({ success: true, data: payment });
  } catch (error) {
    next(error);
  }
};

export const deletePaymentReceived = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const payment = await PaymentReceived.findOneAndDelete(filter);
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment Receipt not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    next(error);
  }
};

import { PaymentAllocationService } from '../services/PaymentAllocationService';

export const autoAllocateCreditNote = async (req: Request, res: Response) => {
  try {
    const result = await PaymentAllocationService.autoAllocateCreditNote(req.params.creditNoteId as string);
    res.status(200).json({ success: true, data: result });
  } catch (e: any) {
    res.status(400).json({ success: false, message: e.message });
  }
};

export const processGatewayPayment = async (req: Request, res: Response) => {
  try {
    const { customerId, amount, paymentMode, referenceNumber } = req.body;
    const payment = await PaymentAllocationService.processGatewayPayment(customerId, amount, paymentMode, referenceNumber);
    res.status(201).json({ success: true, data: payment });
  } catch (e: any) {
    res.status(400).json({ success: false, message: e.message });
  }
};
