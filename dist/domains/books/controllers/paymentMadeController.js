"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendRemittanceAdvice = exports.processDisbursement = exports.deletePaymentMade = exports.updatePaymentMade = exports.getPaymentMadeById = exports.getPaymentsMade = exports.createPaymentMade = void 0;
const PaymentMade_1 = __importDefault(require("../models/PaymentMade"));
const Bill_1 = __importDefault(require("../../inventory/models/Bill"));
const PostingEngine_1 = require("../services/PostingEngine");
const ApprovalWorkflowService_1 = require("../../../core/services/ApprovalWorkflowService");
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const createPaymentMade = async (req, res, next) => {
    try {
        const { orgId, user, userId, userRole, roleId } = await ApprovalWorkflowService_1.ApprovalWorkflowService.resolveUserContext(req);
        let paymentNumber = req.body.paymentNumber;
        if (!paymentNumber) {
            const count = await PaymentMade_1.default.countDocuments({ $or: [{ orgId }, { companyId: orgId }] });
            paymentNumber = `PMT-${String(count + 1).padStart(5, '0')}`;
        }
        const requestedStatus = req.body.status || 'Closed';
        let finalStatus = requestedStatus;
        let finalApprovalStatus = 'Approved';
        const amount = Number(req.body.amount || 0);
        const evalResult = await ApprovalWorkflowService_1.ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'payments_made', amount, user, userRole);
        if (evalResult.requiresApproval) {
            finalStatus = 'Open';
            finalApprovalStatus = 'Pending';
        }
        else {
            finalStatus = 'Closed';
            finalApprovalStatus = 'Approved';
        }
        const vendorId = req.body.vendorId || req.body.vendor;
        const paymentType = req.body.paymentType || 'Bill Payment';
        const paidThrough = req.body.paidThrough || req.body.paidThroughAccountId || 'Chase Business Checking';
        const bills = (req.body.bills || []).map((b) => ({
            billId: b.billId || b.bill,
            amountApplied: Number(b.amountApplied ?? b.amount ?? 0)
        }));
        const doc = await PaymentMade_1.default.create({
            ...req.body,
            vendorId,
            paymentType,
            paidThrough,
            bills,
            paymentNumber,
            status: finalStatus,
            approvalStatus: finalApprovalStatus,
            companyId: orgId,
            orgId,
            createdBy: userId
        });
        if (finalApprovalStatus === 'Pending') {
            await ApprovalWorkflowService_1.ApprovalWorkflowService.submitForApproval({
                orgId,
                module: 'payments_made',
                documentId: doc._id.toString(),
                documentNumber: paymentNumber,
                amount,
                customerOrVendorName: req.body.vendorName || 'Vendor',
                requestedBy: userId || 'system',
                requestedByName: user?.displayName || user?.name || user?.email,
                creatorRoleId: roleId
            });
        }
        else if (finalStatus === 'Closed') {
            // 1. Post to General Ledger
            await PostingEngine_1.PostingEngine.handleEvent('PAYMENT_MADE', {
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
                        const billDoc = await Bill_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(b.billId), orgId));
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
        const populated = await PaymentMade_1.default.findById(doc._id)
            .populate('vendorId', 'displayName companyName')
            .populate('bills.billId', 'billNumber billDate total balanceDue');
        res.status(201).json({ success: true, data: populated || doc });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.createPaymentMade = createPaymentMade;
const getPaymentsMade = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const docs = await PaymentMade_1.default.find(tenantFilter)
            .populate('vendorId', 'displayName companyName')
            .sort({ createdAt: -1 });
        res.status(200).json({ success: true, count: docs.length, data: docs });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.getPaymentsMade = getPaymentsMade;
const getPaymentMadeById = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = { _id: req.params.id, ...tenantFilter };
        const doc = await PaymentMade_1.default.findOne(filter)
            .populate('vendorId', 'displayName email phone')
            .populate('bills.billId', 'billNumber billDate total balanceDue');
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Payment not found' });
        }
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.getPaymentMadeById = getPaymentMadeById;
const updatePaymentMade = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = { _id: req.params.id, ...tenantFilter };
        const doc = await PaymentMade_1.default.findOneAndUpdate(filter, req.body, {
            new: true,
            runValidators: true
        });
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Payment not found' });
        }
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.updatePaymentMade = updatePaymentMade;
const deletePaymentMade = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = { _id: req.params.id, ...tenantFilter };
        const doc = await PaymentMade_1.default.findOneAndDelete(filter);
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Payment not found' });
        }
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.deletePaymentMade = deletePaymentMade;
// @desc    Process Disbursement
const processDisbursement = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = { _id: req.params.id, ...tenantFilter };
        const doc = await PaymentMade_1.default.findOne(filter);
        if (!doc)
            return res.status(404).json({ success: false, message: 'Not found' });
        doc.disbursementStatus = 'Processed';
        await doc.save();
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.processDisbursement = processDisbursement;
// @desc    Send Remittance Advice
const sendRemittanceAdvice = async (req, res, next) => {
    try {
        const { dispatchDocumentByEmail } = await Promise.resolve().then(() => __importStar(require('../../billing/controllers/documentEmailController')));
        return dispatchDocumentByEmail('payment_made', req, res);
    }
    catch (error) {
        next(error);
    }
};
exports.sendRemittanceAdvice = sendRemittanceAdvice;
