import { CurrencyService } from '../services/currencyService';
import { getPagination, paginationMeta } from '../../../core/http/apiResponse';
import { previewPaymentRecovery, recoverPaymentPosting } from '../services/PaymentPostingRecovery';
import { VendorAdvance, createVendorAdvance, actVendorAdvance } from '../services/VendorAdvanceService';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { createHash } from 'node:crypto';
import { lockAccountingState } from '../services/accountingState';
import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { referencesMatchedBill } from '../services/MatchedBillSettlement';
import { getPurchaseReversalActor } from '../services/purchaseReversalAccess';
import { postMatchedVendorPayment, prepareMatchedVendorPayment, reverseVendorBillPayment } from '../services/MatchedVendorPaymentService';
import { TransactionLockError } from '../services/transactionLockService';
import LedgerEntry from '../models/LedgerEntry';
import { ChartOfAccount } from '../models/ChartOfAccount';
import PaymentMade from '../models/PaymentMade';
import Bill from '../../inventory/models/Bill';
import { PostingEngine } from '../services/PostingEngine';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

const managedFields = ['bankReleasedUnrealizedMinor', '_id', 'id', 'orgId', 'companyId', 'createdBy', 'createdAt', 'updatedAt', 'approvalAmount', 'baseCurrency', 'baseTotal', 'postingTotalMinor', 'postingFingerprint', 'settlementSnapshots', 'requestFingerprint', 'managedBillSettlement', 'settlementLedgerEntryId', 'reversal'];

export const createPaymentMade = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);

    if (!resolveStrictOrgId(req)) return res.status(401).json({ success: false, message: 'Organization context is required' });
    if (managedFields.some(field => Object.hasOwn(req.body, field))) {
      return res.status(400).json({ success: false, message: 'Settlement and reversal fields are managed by Books' });
    }

    const requestId = req.body.requestId;
    if (typeof requestId !== 'string' || !/^[\w-]{1,100}$/.test(requestId)) return res.status(400).json({ message: 'A stable payment request ID is required' });
    const requestFingerprint = createHash('sha256').update(JSON.stringify(req.body)).digest('hex');
    const existing = await PaymentMade.findOne({ ...buildTenantFilter(orgId), requestId });
    if (existing) { if (existing.requestFingerprint !== requestFingerprint) return res.status(409).json({ message: 'Payment request ID belongs to different details' }); return res.json({ success: true, data: existing }); }
    let paymentNumber = req.body.paymentNumber;
    if (!paymentNumber) {
      paymentNumber = 'PMT-' + new mongoose.Types.ObjectId().toString().slice(-12).toUpperCase();
    }

    const requestedStatus = req.body.status || 'Closed';
    let finalStatus = requestedStatus;
    let finalApprovalStatus = 'Approved';
    const amount = Number(req.body.amount || 0);

    const currency = req.body.currency || await CurrencyService.getBaseCurrency(orgId);
    const approvalRate = await CurrencyService.getExchangeRate(orgId, currency, new Date(req.body.paymentDate));
    const approvalAmount = Math.round(amount * approvalRate * 100) / 100;
    const evalResult = await ApprovalWorkflowService.evaluateApprovalNeed(
      orgId,
      'payments_made',
      approvalAmount,
      user,
      userRole
    );

    if (evalResult.requiresApproval) {
      finalStatus = 'Open';
      finalApprovalStatus = 'Pending';
    } else {
      finalStatus = 'Closed';
      finalApprovalStatus = 'Approved';
    }

    const vendorId = req.body.vendorId || req.body.vendor;
    const paymentType = req.body.paymentType || 'Bill Payment';
    const paidThrough = req.body.paidThrough || req.body.paidThroughAccountId || '';
    const bills = (req.body.bills || []).map((b: any) => ({
      billId: b.billId || b.bill,
      amountApplied: Number(b.amountApplied ?? b.amount ?? 0)
    }));

    const managed = true;
    if (paymentType !== 'Bill Payment') return res.status(409).json({ message: 'Use the dedicated vendor-advance workflow' });
    if (!managed) {
      for (const allocation of bills) {
        if (allocation.billId && !await Bill.exists(scopedIdFilter(String(allocation.billId), orgId))) {
          return res.status(404).json({ success: false, message: 'Allocated bill not found' });
        }
      }
    }
    const payment = new PaymentMade({
      ...req.body, requestId, requestFingerprint, approvalAmount, currency,
      managedBillSettlement: managed,
      vendorId,
      paymentType,
      paidThrough,
      paidThroughAccountId: mongoose.isValidObjectId(req.body.paidThroughAccountId) ? req.body.paidThroughAccountId : undefined,
      bills,
      paymentNumber,
      status: finalStatus,
      approvalStatus: finalApprovalStatus,
      companyId: orgId,
      orgId,
      createdBy: userId
    });

    const approval = {
      orgId,
      module: 'payments_made',
      documentId: String(payment._id),
      documentNumber: paymentNumber,
      amount: approvalAmount,
      customerOrVendorName: req.body.vendorName || 'Vendor',
      requestedBy: userId,
      requestedByName: user?.displayName || user?.name || user?.email,
      creatorRoleId: roleId
    };

    const pending = finalApprovalStatus === 'Pending';
    const doc = managed ? await mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      if (await PaymentMade.exists({ orgId, paymentNumber, requestId: { $ne: requestId } }).session(session)) throw Object.assign(new Error('This supplier payment number is already recorded'), { statusCode: 409 });
      const retry = await PaymentMade.findOne({ orgId, requestId }).session(session);
      if (retry) { if (retry.requestFingerprint !== requestFingerprint) throw Object.assign(new Error('Payment request ID belongs to different details'), { statusCode: 409 }); return retry; }
      if (pending) {
        await prepareMatchedVendorPayment(orgId, payment, session);
        await ApprovalWorkflowService.submitForApproval(approval, session);
      } else {
        await postMatchedVendorPayment(orgId, payment, session);
      }
      return payment.save({ session });
    }) : await payment.save();

    if (pending && managed) {
      ApprovalWorkflowService.notifyApprovalSubmitted(approval);
    } else if (pending) {
      await ApprovalWorkflowService.submitForApproval(approval);
    } else if (!managed && finalStatus === 'Closed') {
      // 1. Post to General Ledger
      await PostingEngine.handleEvent('PAYMENT_MADE', {
        paymentId: doc._id.toString(),
        companyId: orgId,
        vendorId: doc.vendorId?.toString(),
        amount: doc.amount,
        paymentMode: doc.paymentMode,
        paidThrough: doc.paidThrough,
        referenceNumber: doc.referenceNumber
      });

      // 2. Reduce bill balances if linked (tenant scoped)
      if (doc.bills && Array.isArray(doc.bills)) {
        for (const b of doc.bills) {
          if (b.billId && b.amountApplied) {
            const billDoc = await Bill.findOne(scopedIdFilter(String(b.billId), orgId));
            if (billDoc) {
              const currentBalance = billDoc.balanceDue ?? billDoc.total;
              const newBalance = Math.max(0, currentBalance - b.amountApplied);
              billDoc.balanceDue = newBalance;
              if (newBalance === 0) {
                billDoc.status = 'Paid';
              }
              await billDoc.save();
            }
          }
        }
      }
    }

    const populated = await PaymentMade.findById(doc._id)
      .populate('vendorId', 'displayName companyName')
      .populate('bills.billId', 'billNumber billDate total balanceDue');

    res.status(201).json({ success: true, data: populated || doc });
  } catch (error: any) {
    res.status(error instanceof TransactionLockError ? 409 : error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const getPaymentsMade = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const docs = await PaymentMade.find(tenantFilter)
      .populate('vendorId', 'displayName companyName')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const getPaymentMadeById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const doc = await PaymentMade.findOne(filter)
      .populate('vendorId', 'displayName email phone')
      .populate('bills.billId', 'billNumber billDate total balanceDue');
    if (!doc) {
      const advance = await VendorAdvance.findOne({ _id: req.params.id, orgId: resolveStrictOrgId(req) }).populate({ path: 'vendorId', model: 'Vendor', select: 'displayName companyName' }).lean();
      if (advance) return res.json({ success: true, data: { ...advance, sourceKind: 'VendorAdvance', paymentNumber: advance.number, paymentType: 'Vendor Advance', amount: advance.amountMinor / 100, paymentDate: advance.date } });
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }
    const orgId = resolveStrictOrgId(req);
    const linkedToMatchedBill = Boolean(doc.managedBillSettlement || orgId && await referencesMatchedBill(orgId,
      (doc.bills || []).map((line: { billId: any }) => line.billId?._id || line.billId)));
    const reversalAuthorized = Boolean(orgId && linkedToMatchedBill && doc.status === 'Closed' &&
      await getPurchaseReversalActor(req, orgId, 'payments_made'));
    const reversalLedger = orgId && doc.reversal ? await LedgerEntry.findOne({
      orgId, _id: doc.reversal.ledgerEntryId, transactionType: 'PaymentMadeReversal'
    }).lean() : null;
    const postings = orgId ? await LedgerEntry.find({ orgId, $or: [{ transactionId: String(doc._id), transactionType: 'PaymentMade' }, ...(doc.reversal?.ledgerEntryId ? [{ _id: doc.reversal.ledgerEntryId }] : [])] }).lean() : [];
    const accountIds = postings.flatMap(entry => entry.lines).map(line => String(line.accountId)).filter(id => mongoose.isValidObjectId(id));
    const accounts = orgId && accountIds.length
      ? await ChartOfAccount.find({ orgId, _id: { $in: accountIds } }).select('accountName').lean()
      : [];
    const names = new Map(accounts.map(account => [String(account._id), account.accountName]));
    res.status(200).json({ success: true, data: {
      ...doc.toObject(), linkedToMatchedBill, reversalAuthorized, ledgerEntries: postings.map(entry => ({ ...entry, lines: entry.lines.map(line => ({ ...line, accountName: names.get(String(line.accountId)) || String(line.accountId) })) })),
      reversalLedger: reversalLedger ? { ...reversalLedger, lines: reversalLedger.lines.map(line => ({
        ...line, accountName: names.get(String(line.accountId)) || String(line.accountId)
      })) } : null
    } });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const reversePaymentMade = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const actor = await getPurchaseReversalActor(req, orgId, 'payments_made');
    if (!actor) return res.status(403).json({ success: false, message: 'Payment reversal permission is required' });
    const payment = await reverseVendorBillPayment(orgId, String(req.params.id), req.body, actor);
    res.json({ success: true, data: payment });
  } catch (error) { next(error); }
};

export const updatePaymentMade = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const previous = await PaymentMade.findOne(filter).select('bills status managedBillSettlement settlementLedgerEntryId approvalStatus').lean();
    if (!previous) return res.status(404).json({ success: false, message: 'Payment not found' });
    if (previous.managedBillSettlement || previous.settlementLedgerEntryId || previous.status === 'Closed' || previous.approvalStatus === 'Pending') return res.status(409).json({ message: 'Reverse posted payments or resolve their approval; financial history cannot be edited' });
    const body = req.body || {};
    if (Object.keys(body).some(key => key.startsWith('$') || key.includes('.') || managedFields.includes(key))) {
      return res.status(400).json({ success: false, message: 'Use payment fields for updates' });
    }
    const ids = [...(previous.bills || []), ...(Array.isArray(body.bills) ? body.bills : [])]
      .map(line => line.billId || (line as any).bill);
    const orgId = resolveStrictOrgId(req);
    if (orgId && await referencesMatchedBill(orgId, ids)) {
      return res.status(409).json({ success: false, message: 'Payments linked to a matched bill require a settlement correction' });
    }
    if (await LedgerEntry.exists({ orgId, transactionId: String(previous._id) })) return res.status(409).json({ message: 'Retain posted accounting history and use its correction workflow' });
    const allowed = ['notes', 'referenceNumber'];
    if (Object.keys(body).some(key => !allowed.includes(key))) return res.status(409).json({ message: 'Only unposted payment notes/reference can be edited; create a reviewed correction for financial changes' });
    const doc = await PaymentMade.findOneAndUpdate(filter, { $set: Object.fromEntries(allowed.filter(key => body[key] !== undefined).map(key => [key, body[key]])) }, {
      new: true,
      runValidators: true
    });
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const deletePaymentMade = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const orgId = resolveStrictOrgId(req);
    const previous = await PaymentMade.findOne(filter).select('bills status managedBillSettlement settlementLedgerEntryId approvalStatus').lean();
    if (!previous) return res.status(404).json({ success: false, message: 'Payment not found' });
    if (previous.managedBillSettlement || previous.settlementLedgerEntryId || previous.status === 'Closed' || previous.approvalStatus === 'Pending') return res.status(409).json({ message: 'Payment accounting and approval history cannot be deleted' });
    if (orgId && await referencesMatchedBill(orgId, (previous.bills || []).map((line: { billId: unknown }) => line.billId))) {
      return res.status(409).json({ success: false, message: 'Payments linked to a matched bill require a settlement reversal' });
    }
    if (await LedgerEntry.exists({ orgId, transactionId: String(previous._id) })) return res.status(409).json({ message: 'Posted payment history cannot be deleted' });
    const doc = await PaymentMade.findOneAndDelete(filter);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error: any) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

// @desc    Process Disbursement
export const processDisbursement = async (_req: Request, res: Response) => res.status(409).json({ success: false, message: 'Record the actual manual payment and bank reference; ERP does not initiate a bank disbursement' });

// @desc    Send Remittance Advice
export const sendRemittanceAdvice = async (req: any, res: any, next: any) => {
  try {
    const { dispatchDocumentByEmail } = await import('../../billing/controllers/documentEmailController');
    return dispatchDocumentByEmail('payment_made', req, res);
  } catch (error) { next(error); }
};

export const vendorAdvanceHandler = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor) return res.status(401).json({ message: 'Verified workspace actor is required' });
    if (!actor.isAdmin && actor.permissions.books?.purchases?.payments_made?.approve !== true && req.method !== 'GET' && req.params.advanceId) return res.status(403).json({ message: 'Supplier advance posting requires payment approval permission' });
    if (req.method === 'GET') { const { page, limit, skip } = getPagination(req.query as Record<string, unknown>); const [data, total] = await Promise.all([VendorAdvance.find({ orgId }).sort({ date: -1, _id: -1 }).skip(skip).limit(limit).lean(), VendorAdvance.countDocuments({ orgId })]); return res.json({ success: true, data, meta: paginationMeta(page, limit, total) }); }
    const context = await ApprovalWorkflowService.resolveUserContext(req);
    const advanceApprovalAmount = req.params.advanceId ? 0 : Math.round(Number(req.body.amount) * await CurrencyService.getExchangeRate(orgId, req.body.currency, new Date(req.body.date)) * 100) / 100;
    const evaluation = req.params.advanceId ? { requiresApproval: false } : await ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'payments_made', advanceApprovalAmount, { ...context.user, isAdmin: actor.isAdmin }, context.userRole);
    const data = req.params.advanceId ? await actVendorAdvance(orgId, String(req.params.advanceId), actor.id, req.body) : await createVendorAdvance(orgId, actor.id, req.body, { requiresApproval: evaluation.requiresApproval, roleId: context.roleId, requestedByName: actor.name });
    res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const paymentRecoveryHandler = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req), actor = orgId ? await getWorkspaceActor(req, orgId) : null;
    if (!orgId || !actor || !actor.isAdmin && actor.permissions.books?.purchases?.payments_made?.approve !== true) return res.status(403).json({ message: 'Supplier payment approval access is required for historical recovery' });
    res.json({ success: true, data: req.method === 'GET' ? await previewPaymentRecovery(orgId, String(req.params.id)) : await recoverPaymentPosting(orgId, String(req.params.id), actor.id, req.body) });
  } catch (error) { next(error); }
};
