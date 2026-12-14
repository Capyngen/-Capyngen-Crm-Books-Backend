import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { referencesMatchedBill } from '../../books/services/MatchedBillSettlement';
import { reverseSupplierCreditRefund, changeMatchedCreditAllocation, getMatchedCreditBills, getSupplierRefundAccounts, recordSupplierCreditRefund, postMatchedVendorCredit, prepareMatchedCredit, reverseMatchedCredit } from '../../books/services/MatchedVendorCreditService';
import { getPurchaseReversalActor } from '../../books/services/purchaseReversalAccess';
import { TransactionLockError } from '../../books/services/transactionLockService';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import LedgerEntry from '../../books/models/LedgerEntry';
import { PostingEngine } from '../../books/services/PostingEngine';
import VendorCredit from '../models/VendorCredit';
import Bill from '../models/Bill';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { confirmBilledReturnCredit } from '../../books/services/BilledSupplierReturnAccounting';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';

function creditBillIds(credit: { billId?: unknown; appliedToBills?: { billId: unknown }[] }) {
  return [credit.billId, ...(Array.isArray(credit.appliedToBills) ? credit.appliedToBills.map(line => line?.billId) : [])]
    .filter(id => id != null);
}


async function canPostReturnCredit(req: Request, orgId: string) {
  const actor = await getWorkspaceActor(req, orgId);
  const product = 'books';
  return actor?.isAdmin || actor?.permissions[product]?.purchases?.vendor_credits?.approve === true;
}

export const postSupplierReturnCredit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId || !await canPostReturnCredit(req, orgId)) {
      return res.status(403).json({ success: false, message: 'Vendor credit approval permission is required' });
    }
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Vendor credit not found' });
    const data = await confirmBilledReturnCredit(orgId, String(req.params.id), req.body || {});
    res.json({ success: true, data });
  } catch (error) { vendorCreditError(error, res, next); }
};

export const supplierReturnRefund = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    const actor = orgId && await getPurchaseReversalActor(req, orgId, 'vendor_credits', true);
    if (!orgId || !actor) return res.status(403).json({ success: false, message: 'Vendor credit settlement permission is required' });
    const data = req.method === 'GET'
      ? { accounts: await getSupplierRefundAccounts(orgId) }
      : await recordSupplierCreditRefund(orgId, String(req.params.id), req.body || {}, actor);
    res.json({ success: true, data });
  } catch (error) { vendorCreditError(error, res, next); }
};

const managedFields = ['replacedSupplierReturnId', 'replacementCreditId', 'baseCurrency', 'baseTotal', 'postingTotalMinor', 'returnClearingBaseMinor', 'returnWithheld', 'supplierReturnId', 'returnedBillLines', 'returnTax', 'managedSettlement', 'postingId', 'vendorCreditKey', 'allocationHistory', 'reversal'];

function vendorCreditError(error: unknown, res: Response, next: NextFunction) {
  if (error instanceof TransactionLockError) return res.status(409).json({ success: false, message: error.message });
  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000 && error.keyPattern?.vendorCreditKey) {
    return res.status(409).json({ success: false, message: 'This supplier credit number is already recorded for the vendor' });
  }
  next(error);
}

export const createVendorCredit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);

    if (!resolveStrictOrgId(req)) return res.status(401).json({ success: false, message: 'Organization context is required' });

    if (managedFields.some(field => Object.hasOwn(req.body || {}, field))) {
      return res.status(400).json({ success: false, message: 'Settlement and reversal fields are managed by Books' });
    }
    const linkedBillIds = [...new Set(creditBillIds(req.body || {}).map(String))];
    if (linkedBillIds.some(id => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({ success: false, message: 'Enter valid bill IDs' });
    }
    if (linkedBillIds.length) {
      const linked = await Bill.countDocuments({ $and: [
        buildTenantFilter(orgId), { _id: { $in: linkedBillIds }, vendorId: req.body.vendorId }
      ] });
      if (linked !== linkedBillIds.length) {
        return res.status(404).json({ success: false, message: 'A linked bill is unavailable for this vendor' });
      }
    }
    const managed = await referencesMatchedBill(orgId, linkedBillIds);
    let vendorCreditNumber = req.body.vendorCreditNumber;
    if (managed) {
      vendorCreditNumber = typeof vendorCreditNumber === 'string' ? vendorCreditNumber.trim() : '';
      if (!vendorCreditNumber || vendorCreditNumber.length > 100) {
        return res.status(400).json({ success: false, message: 'Enter the supplier credit number (up to 100 characters)' });
      }
      if (req.body.status === 'Draft') {
        return res.status(400).json({ success: false, message: 'Submit this financial credit to the posting or approval workflow' });
      }
    }
    if (!vendorCreditNumber) {
      const count = await VendorCredit.countDocuments({ $or: [{ orgId }, { companyId: orgId }] });
      vendorCreditNumber = `DN-${String(count + 1).padStart(5, '0')}`;
    }

    const requestedStatus = req.body.status || 'Open';
    let finalStatus = requestedStatus;
    let finalApprovalStatus = 'Approved';

    const total = Number(req.body.totalAmount || req.body.total || 0);
    if (managed && (!Number.isFinite(total) || total <= 0 || !Number.isFinite(Number(req.body.subTotal)) || Number(req.body.taxTotal || 0) !== 0 || Number(req.body.taxWithheldAmount || 0) !== 0)) {
      return res.status(400).json({ success: false, message: 'Enter a positive financial credit amount with no tax or withholding' });
    }

    if (requestedStatus === 'Draft') {
      finalStatus = 'Draft';
      finalApprovalStatus = 'Draft';
    } else {
      const evalResult = await ApprovalWorkflowService.evaluateApprovalNeed(
        orgId,
        'vendor_credits',
        total,
        user,
        userRole
      );

      if (evalResult.requiresApproval) {
        finalStatus = 'Draft';
        finalApprovalStatus = 'Pending';
      } else {
        finalStatus = 'Open';
        finalApprovalStatus = 'Approved';
      }
    }

    const doc = new VendorCredit({
      ...req.body,
      managedSettlement: managed,
      vendorCreditKey: managed ? vendorCreditNumber.toUpperCase() : undefined,
      vendorCreditNumber,
      totalAmount: total,
      status: finalStatus,
      approvalStatus: finalApprovalStatus,
      companyId: orgId,
      orgId,
      createdBy: userId
    });

    const approval = {
      orgId, module: 'vendor_credits', documentId: String(doc._id), documentNumber: vendorCreditNumber, amount: total,
      customerOrVendorName: req.body.vendorName || 'Vendor', requestedBy: userId || 'system',
      requestedByName: user?.displayName || user?.name || user?.email, creatorRoleId: roleId
    };
    const pending = finalApprovalStatus === 'Pending';
    const vc = managed ? await mongoose.connection.transaction(async session => {
      if (finalStatus === 'Draft') {
        await prepareMatchedCredit(orgId, doc, session);
        doc.remainingCredits = 0;
        if (pending) await ApprovalWorkflowService.submitForApproval(approval, session);
      } else {
        await postMatchedVendorCredit(orgId, doc, session);
      }
      return doc.save({ session });
    }) : await doc.save();

    if (pending && managed) {
      ApprovalWorkflowService.notifyApprovalSubmitted(approval);
    } else if (pending) {
      await ApprovalWorkflowService.submitForApproval(approval);
    } else if (!managed && finalStatus !== 'Draft') {
      const payload = {
        creditId: vc._id.toString(),
        companyId: orgId,
        vendorId: vc.vendorId?.toString(),
        total
      };
      await PostingEngine.handleEvent('VENDOR_CREDIT_APPROVED', payload);
    }

    const populated = await VendorCredit.findById(vc._id).populate('vendorId', 'displayName companyName');
    res.status(201).json({ success: true, data: populated || vc });
  } catch (error) {
    vendorCreditError(error, res, next);
  }
};

export const getVendorCredits = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    const filter = buildTenantFilter(orgId ?? '');
    const docs = await VendorCredit.find(filter)
      .populate('vendorId', 'displayName companyName')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (error) {
    next(error);
  }
};

export const getVendorCreditById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId || !mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Vendor credit not found' });
    }
    const doc = await VendorCredit.findOne(scopedIdFilter(String(req.params.id), orgId))
      .populate('vendorId', 'displayName companyName')
      .populate('appliedToBills.billId', 'billNumber');
    if (!doc) return res.status(404).json({ success: false, message: 'Vendor credit not found' });

    const linked = doc.managedSettlement || (doc.billId && await referencesMatchedBill(orgId, [doc.billId]));
    const posted = ['Open', 'Closed'].includes(doc.status);
    const canAllocate = Boolean(doc.managedSettlement && posted && await getPurchaseReversalActor(req, orgId, 'vendor_credits', true));
    const canReverse = Boolean(linked && posted && await getPurchaseReversalActor(req, orgId, 'vendor_credits'));
    const entries = await LedgerEntry.find({ orgId, $or: [
      { transactionId: String(doc._id), transactionType: 'VendorCredit' },
      { _id: { $in: (doc.refunds || []).flatMap((refund: { ledgerId?: mongoose.Types.ObjectId }) => refund.ledgerId ? [refund.ledgerId] : []) },
        transactionType: 'VendorCreditRefund' },
      { _id: { $in: (doc.allocationHistory || []).flatMap((row: { ledgerIds?: mongoose.Types.ObjectId[] }) => row.ledgerIds || []) } },
      { _id: { $in: (doc.refunds || []).flatMap((row: { reversal?: { ledgerId?: mongoose.Types.ObjectId } }) => row.reversal?.ledgerId ? [row.reversal.ledgerId] : []) } },
      ...(doc.reversal ? [{ _id: doc.reversal.ledgerEntryId, transactionType: 'VendorCreditReversal' as const }] : [])
    ] }).lean();
    const accountIds = entries.flatMap(entry => entry.lines.map(line => String(line.accountId))).filter(id => mongoose.isValidObjectId(id));
    const accounts = await ChartOfAccount.find({ orgId, _id: { $in: accountIds } }).select('accountName').lean();
    const names = new Map(accounts.map(account => [String(account._id), account.accountName]));
    res.json({ success: true, data: {
      ...doc.toObject(), linked, canAllocate, canReverse,
      canReverseRefund: Boolean(posted && await getPurchaseReversalActor(req, orgId, 'vendor_credits')),
      canRecordRefund: Boolean(doc.supplierReturnId && canAllocate && (doc.remainingCredits || 0) > 0),
      canPostReturnCredit: Boolean(doc.supplierReturnId && doc.status === 'Draft' && await canPostReturnCredit(req, orgId)),
      ledgerEntries: entries.map(entry => ({
        ...entry, lines: entry.lines.map(line => ({
          ...line, accountName: names.get(String(line.accountId)) || String(line.accountId)
        }))
      }))
    } });
  } catch (error) {
    next(error);
  }
};

export const getCreditBillOptions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    if (!await getPurchaseReversalActor(req, orgId, 'vendor_credits', true)) {
      return res.status(403).json({ success: false, message: 'Vendor credit allocation permission is required' });
    }
    const data = await getMatchedCreditBills(orgId, String(req.params.id));
    res.json({ success: true, data });
  } catch (error) { vendorCreditError(error, res, next); }
};

export const allocateVendorCredit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const actor = await getPurchaseReversalActor(req, orgId, 'vendor_credits', req.body?.action === 'Apply');
    if (!actor) return res.status(403).json({ success: false, message: 'Vendor credit allocation permission is required' });
    const data = await changeMatchedCreditAllocation(orgId, String(req.params.id), req.body, actor);
    res.json({ success: true, data });
  } catch (error) { vendorCreditError(error, res, next); }
};

export const reverseVendorCredit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const actor = await getPurchaseReversalActor(req, orgId, 'vendor_credits');
    if (!actor) return res.status(403).json({ success: false, message: 'Vendor credit reversal permission is required' });
    const data = await reverseMatchedCredit(orgId, String(req.params.id), req.body?.reason, actor);
    res.json({ success: true, data });
  } catch (error) { vendorCreditError(error, res, next); }
};

export const updateVendorCredit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const filter = { _id: req.params.id, ...buildTenantFilter(orgId) };
    const previous = await VendorCredit.findOne(filter).select('billId appliedToBills managedSettlement reversal').lean();
    if (!previous) return res.status(404).json({ success: false, message: 'Vendor credit not found' });
    const body = req.body || {};
    if (Object.keys(body).some(key => key.startsWith('$') || key.includes('.') || managedFields.includes(key))) {
      return res.status(400).json({ success: false, message: 'Use vendor credit fields for updates' });
    }
    if (previous.managedSettlement || previous.reversal || await referencesMatchedBill(orgId, [...creditBillIds(previous), ...creditBillIds(body)])) {
      return res.status(409).json({ success: false, message: 'Vendor credits linked to a matched bill require a settlement correction' });
    }
    const doc = await VendorCredit.findOneAndUpdate(filter, req.body, { new: true, runValidators: true });
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Vendor Credit not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error) {
    next(error);
  }
};

export const deleteVendorCredit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Organization context is required' });
    const filter = { _id: req.params.id, ...buildTenantFilter(orgId) };
    const previous = await VendorCredit.findOne(filter).select('billId appliedToBills managedSettlement reversal').lean();
    if (!previous) return res.status(404).json({ success: false, message: 'Vendor credit not found' });
    if (previous.managedSettlement || previous.reversal || await referencesMatchedBill(orgId, creditBillIds(previous))) {
      return res.status(409).json({ success: false, message: 'Vendor credits linked to a matched bill require a settlement reversal' });
    }
    const doc = await VendorCredit.findOneAndDelete(filter);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Vendor Credit not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    next(error);
  }
};

export const reverseSupplierRefund = async (req: Request, res: Response, next: NextFunction) => {
  try { const orgId = resolveStrictOrgId(req), actor = orgId && await getPurchaseReversalActor(req, orgId, 'vendor_credits');
    if (!orgId || !actor) return res.status(403).json({ message: 'Vendor credit settlement permission is required' });
    res.json({ success: true, data: await reverseSupplierCreditRefund(orgId, String(req.params.id), req.body.reference, req.body.reason, actor) });
  } catch (error) { vendorCreditError(error, res, next); }
};
