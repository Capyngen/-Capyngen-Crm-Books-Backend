"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getVendorCredits = exports.getVendorPayments = exports.getVendorPurchaseOrders = exports.getVendorBills = exports.getVendorActivity = exports.getVendorStatement = exports.getVendorTransactions = exports.deleteVendor = exports.updateVendorOnboarding = exports.updateVendor = exports.getVendorById = exports.getVendors = exports.createVendor = void 0;
const context_1 = require("../../../context");
const mongoose_1 = __importDefault(require("mongoose"));
const Vendor_1 = __importDefault(require("../models/Vendor"));
const Bill_1 = __importDefault(require("../models/Bill"));
const PurchaseOrder_1 = __importDefault(require("../models/PurchaseOrder"));
const PaymentMade_1 = __importDefault(require("../../books/models/PaymentMade"));
const VendorCredit_1 = __importDefault(require("../models/VendorCredit"));
// @desc    Create new Vendor
// @route   POST /api/v1/books/sales/Vendors
const createVendor = async (req, res, next) => {
    try {
        const orgId2 = req.org?._id || context_1.requestContext.getStore()?.orgId;
        const doc = await Vendor_1.default.create({ ...req.body, orgId: orgId2 || req.body.orgId, companyId: orgId2 || req.body.companyId, createdBy: req.user?._id });
        res.status(201).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.createVendor = createVendor;
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
// @desc    Get all Vendors
// @route   GET /api/v1/books/sales/Vendors
const getVendors = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const [docs, openBills, vendorCredits] = await Promise.all([
            Vendor_1.default.find(tenantFilter).sort({ createdAt: -1 }).lean(),
            Bill_1.default.find({ ...tenantFilter, status: { $nin: ['Draft', 'Void', 'Paid'] } }).select('vendorId balanceDue totalAmount total').lean(),
            VendorCredit_1.default.find({ ...tenantFilter, status: { $nin: ['Draft', 'Void', 'Closed'] } }).select('vendorId remainingCredits totalAmount total').lean()
        ]);
        const payableMap = new Map();
        for (const b of openBills) {
            const vId = String(b.vendorId || '');
            if (!vId)
                continue;
            const due = Math.max(0, Number(b.balanceDue ?? b.totalAmount ?? b.total ?? 0));
            payableMap.set(vId, (payableMap.get(vId) || 0) + due);
        }
        const creditMap = new Map();
        for (const vc of vendorCredits) {
            const vId = String(vc.vendorId || '');
            if (!vId)
                continue;
            const rem = Math.max(0, Number(vc.remainingCredits ?? vc.totalAmount ?? vc.total ?? 0));
            creditMap.set(vId, (creditMap.get(vId) || 0) + rem);
        }
        const enriched = docs.map((v) => {
            const vId = String(v._id);
            const payable = (payableMap.get(vId) || 0) + Number(v.openingBalance || 0);
            return {
                ...v,
                outstandingPayable: payable,
                payables: payable,
                unusedCredits: creditMap.get(vId) || 0
            };
        });
        res.status(200).json({ success: true, count: enriched.length, data: enriched });
    }
    catch (error) {
        next(error);
    }
};
exports.getVendors = getVendors;
// @desc    Get single Vendor
// @route   GET /api/v1/books/sales/Vendors/:id
const getVendorById = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        const doc = await Vendor_1.default.findOne(filter).lean();
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Vendor not found' });
        }
        const [openBills, vendorCredits] = await Promise.all([
            Bill_1.default.find({ ...tenantFilter, vendorId: doc._id, status: { $nin: ['Draft', 'Void', 'Paid'] } }).select('balanceDue totalAmount total').lean(),
            VendorCredit_1.default.find({ ...tenantFilter, vendorId: doc._id, status: { $nin: ['Draft', 'Void', 'Closed'] } }).select('remainingCredits totalAmount total').lean()
        ]);
        const billDue = openBills.reduce((s, b) => s + Math.max(0, Number(b.balanceDue ?? b.totalAmount ?? b.total ?? 0)), 0);
        const unusedCredits = vendorCredits.reduce((s, vc) => s + Math.max(0, Number(vc.remainingCredits ?? vc.totalAmount ?? vc.total ?? 0)), 0);
        const payable = billDue + Number(doc.openingBalance || 0);
        res.status(200).json({
            success: true,
            data: {
                ...doc,
                outstandingPayable: payable,
                payables: payable,
                unusedCredits
            }
        });
    }
    catch (error) {
        next(error);
    }
};
exports.getVendorById = getVendorById;
// @desc    Update Vendor
// @route   PUT /api/v1/books/sales/Vendors/:id
const updateVendor = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        const doc = await Vendor_1.default.findOneAndUpdate(filter, req.body, {
            new: true,
            runValidators: true
        });
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Vendor not found' });
        }
        res.status(200).json({ success: true, data: doc });
    }
    catch (error) {
        next(error);
    }
};
exports.updateVendor = updateVendor;
const VendorOnboardingService_1 = require("../services/VendorOnboardingService");
const updateVendorOnboarding = async (req, res) => {
    try {
        const { status, notes } = req.body;
        const vendor = await VendorOnboardingService_1.VendorOnboardingService.updateOnboardingStatus(req.params.id, status, 'system-user', notes);
        res.status(200).json({ success: true, data: vendor });
    }
    catch (e) {
        res.status(400).json({ success: false, message: e.message });
    }
};
exports.updateVendorOnboarding = updateVendorOnboarding;
const deleteVendor = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        const doc = await Vendor_1.default.findOneAndDelete(filter);
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Vendor not found' });
        }
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        next(error);
    }
};
exports.deleteVendor = deleteVendor;
const getVendorTransactions = async (req, res, next) => {
    try {
        const vendorId = String(req.params.id || "");
        const vendor = await Vendor_1.default.findById(vendorId).lean();
        if (!vendor) {
            return res.status(404).json({ success: false, message: 'Vendor not found' });
        }
        const vendorFilter = {
            $or: [
                { vendorId: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendorId: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { vendor: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendor: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { 'vendor._id': vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ 'vendor._id': new mongoose_1.default.Types.ObjectId(vendorId) }] : [])
            ]
        };
        const [bills, purchaseOrders, paymentsMade, vendorCredits] = await Promise.all([
            Bill_1.default.find(vendorFilter).sort({ billDate: -1, createdAt: -1 }).lean(),
            PurchaseOrder_1.default.find(vendorFilter).sort({ orderDate: -1, createdAt: -1 }).lean(),
            PaymentMade_1.default.find(vendorFilter).sort({ paymentDate: -1, createdAt: -1 }).lean(),
            VendorCredit_1.default.find(vendorFilter).sort({ creditDate: -1, createdAt: -1 }).lean()
        ]);
        res.status(200).json({
            success: true,
            data: {
                bills,
                purchaseOrders,
                paymentsMade,
                vendorCredits
            }
        });
    }
    catch (error) {
        next(error);
    }
};
exports.getVendorTransactions = getVendorTransactions;
const getVendorStatement = async (req, res, next) => {
    try {
        const vendorId = String(req.params.id || "");
        const vendor = await Vendor_1.default.findById(vendorId).lean();
        if (!vendor) {
            return res.status(404).json({ success: false, message: 'Vendor not found' });
        }
        const { startDate, endDate } = req.query;
        const start = startDate ? new Date(startDate) : new Date(0);
        const end = endDate ? new Date(endDate) : new Date();
        const vendorFilter = {
            $or: [
                { vendorId: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendorId: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { vendor: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendor: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { 'vendor._id': vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ 'vendor._id': new mongoose_1.default.Types.ObjectId(vendorId) }] : [])
            ]
        };
        const [bills, payments, vendorCredits] = await Promise.all([
            Bill_1.default.find({ ...vendorFilter, billDate: { $gte: start, $lte: end }, status: { $ne: 'Draft' } }).lean(),
            PaymentMade_1.default.find({ ...vendorFilter, paymentDate: { $gte: start, $lte: end } }).lean(),
            VendorCredit_1.default.find({ ...vendorFilter, creditDate: { $gte: start, $lte: end }, status: { $ne: 'Draft' } }).lean()
        ]);
        const openingBalance = Number(vendor.openingBalance || 0);
        const statementLines = [];
        // Bills are Credits to Vendor (increase company payable liability)
        bills.forEach(b => {
            statementLines.push({
                date: b.billDate || b.createdAt,
                type: 'Bill',
                reference: b.billNumber,
                details: `Vendor Bill #${b.billNumber}`,
                debit: 0,
                credit: Number(b.totalAmount || b.total || 0)
            });
        });
        // Payments Made are Debits to Vendor (reduce company liability)
        payments.forEach(pmt => {
            statementLines.push({
                date: pmt.paymentDate || pmt.createdAt,
                type: 'Payment Made',
                reference: pmt.paymentNumber,
                details: `Disbursement #${pmt.paymentNumber} via ${pmt.paidThrough || pmt.paymentMode || 'Bank'}`,
                debit: Number(pmt.amount || 0),
                credit: 0
            });
        });
        // Vendor Credits are Debits to Vendor (reduce company liability)
        vendorCredits.forEach(vc => {
            statementLines.push({
                date: vc.creditDate || vc.createdAt,
                type: 'Vendor Credit',
                reference: vc.vendorCreditNumber,
                details: `Vendor Debit Note #${vc.vendorCreditNumber}`,
                debit: Number(vc.totalAmount || vc.total || 0),
                credit: 0
            });
        });
        // Sort chronologically
        statementLines.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        let runningBalance = openingBalance;
        let totalDebit = 0;
        let totalCredit = 0;
        const transactions = statementLines.map(line => {
            runningBalance = runningBalance + line.credit - line.debit;
            totalDebit += line.debit;
            totalCredit += line.credit;
            return {
                ...line,
                balance: Math.round(runningBalance * 100) / 100
            };
        });
        res.status(200).json({
            success: true,
            data: {
                vendor: {
                    id: vendor._id,
                    name: vendor.displayName || vendor.companyName,
                    companyName: vendor.companyName,
                    email: vendor.email,
                    phone: vendor.phone,
                    currency: vendor.currency || 'INR',
                    billingAddress: vendor.billingAddress
                },
                period: {
                    startDate: start,
                    endDate: end
                },
                openingBalance,
                totalDebit: Math.round(totalDebit * 100) / 100,
                totalCredit: Math.round(totalCredit * 100) / 100,
                closingBalance: Math.round(runningBalance * 100) / 100,
                transactions
            }
        });
    }
    catch (error) {
        next(error);
    }
};
exports.getVendorStatement = getVendorStatement;
const getVendorActivity = async (req, res, next) => {
    try {
        const vendorId = String(req.params.id || "");
        const vendor = await Vendor_1.default.findById(vendorId).lean();
        if (!vendor) {
            return res.status(404).json({ success: false, message: 'Vendor not found' });
        }
        const vendorFilter = {
            $or: [
                { vendorId: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendorId: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { vendor: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendor: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { 'vendor._id': vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ 'vendor._id': new mongoose_1.default.Types.ObjectId(vendorId) }] : [])
            ]
        };
        const [bills, purchaseOrders, payments, credits] = await Promise.all([
            Bill_1.default.find(vendorFilter).sort({ createdAt: -1, billDate: -1 }).limit(20).lean(),
            PurchaseOrder_1.default.find(vendorFilter).sort({ createdAt: -1, orderDate: -1 }).limit(10).lean(),
            PaymentMade_1.default.find(vendorFilter).sort({ createdAt: -1, paymentDate: -1 }).limit(20).lean(),
            VendorCredit_1.default.find(vendorFilter).sort({ createdAt: -1, creditDate: -1 }).limit(10).lean()
        ]);
        const activityList = [];
        // 1. Initial Onboarding Event
        activityList.push({
            id: `act-vnd-create-${vendor._id}`,
            action: 'Vendor Onboarded',
            type: 'create',
            title: 'Vendor Profile Registered',
            description: `Vendor "${vendor.displayName || vendor.companyName}" was onboarded into Supply Chain master.`,
            actorName: vendor.createdByName || 'Procurement Team',
            role: 'Procurement',
            timestamp: vendor.createdAt || new Date(),
            date: vendor.createdAt || new Date(),
            status: vendor.status || 'Active'
        });
        // 2. Bills
        bills.forEach(b => {
            activityList.push({
                id: `act-bill-${b._id}`,
                action: 'Bill Received',
                type: 'bill',
                title: `Bill #${b.billNumber} Logged`,
                description: `Payable: ₹${Number(b.totalAmount || b.total || 0).toLocaleString('en-IN')}`,
                referenceId: b._id,
                referenceNumber: b.billNumber,
                actorName: 'Accounts Payable',
                timestamp: b.createdAt || b.billDate,
                date: b.billDate || b.createdAt,
                status: b.status
            });
        });
        // 3. Purchase Orders
        purchaseOrders.forEach(po => {
            activityList.push({
                id: `act-po-${po._id}`,
                action: 'Purchase Order Issued',
                type: 'purchase_order',
                title: `PO #${po.purchaseOrderNumber || po.poNumber} Issued`,
                description: `Committed value: ₹${Number(po.totalAmount || po.total || 0).toLocaleString('en-IN')}`,
                referenceId: po._id,
                referenceNumber: po.purchaseOrderNumber || po.poNumber,
                actorName: 'Procurement Officer',
                timestamp: po.createdAt || po.orderDate,
                date: po.orderDate || po.createdAt,
                status: po.status
            });
        });
        // 4. Payments Made
        payments.forEach(pmt => {
            activityList.push({
                id: `act-pmt-${pmt._id}`,
                action: 'Payment Disbursed',
                type: 'payment',
                title: `Disbursement #${pmt.paymentNumber}`,
                description: `Paid ₹${(pmt.amount || 0).toLocaleString('en-IN')} via ${pmt.paidThrough || pmt.paymentMode || 'Bank'}`,
                referenceId: pmt._id,
                referenceNumber: pmt.paymentNumber,
                actorName: 'Treasury / Accounts',
                timestamp: pmt.createdAt || pmt.paymentDate,
                date: pmt.paymentDate || pmt.createdAt,
                status: 'Paid'
            });
        });
        activityList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        res.status(200).json({
            success: true,
            data: activityList,
            timeline: activityList,
            count: activityList.length
        });
    }
    catch (error) {
        next(error);
    }
};
exports.getVendorActivity = getVendorActivity;
const getVendorBills = async (req, res, next) => {
    try {
        const vendorId = String(req.params.id || "");
        const vendorFilter = {
            $or: [
                { vendorId: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendorId: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { vendor: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendor: new mongoose_1.default.Types.ObjectId(vendorId) }] : [])
            ]
        };
        const bills = await Bill_1.default.find(vendorFilter).sort({ billDate: -1, createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: bills.length, data: bills });
    }
    catch (error) {
        next(error);
    }
};
exports.getVendorBills = getVendorBills;
const getVendorPurchaseOrders = async (req, res, next) => {
    try {
        const vendorId = String(req.params.id || "");
        const vendorFilter = {
            $or: [
                { vendorId: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendorId: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { vendor: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendor: new mongoose_1.default.Types.ObjectId(vendorId) }] : [])
            ]
        };
        const pos = await PurchaseOrder_1.default.find(vendorFilter).sort({ orderDate: -1, createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: pos.length, data: pos });
    }
    catch (error) {
        next(error);
    }
};
exports.getVendorPurchaseOrders = getVendorPurchaseOrders;
const getVendorPayments = async (req, res, next) => {
    try {
        const vendorId = String(req.params.id || "");
        const vendorFilter = {
            $or: [
                { vendorId: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendorId: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { vendor: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendor: new mongoose_1.default.Types.ObjectId(vendorId) }] : [])
            ]
        };
        const pmts = await PaymentMade_1.default.find(vendorFilter).sort({ paymentDate: -1, createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: pmts.length, data: pmts });
    }
    catch (error) {
        next(error);
    }
};
exports.getVendorPayments = getVendorPayments;
const getVendorCredits = async (req, res, next) => {
    try {
        const vendorId = String(req.params.id || "");
        const vendorFilter = {
            $or: [
                { vendorId: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendorId: new mongoose_1.default.Types.ObjectId(vendorId) }] : []),
                { vendor: vendorId },
                ...(mongoose_1.default.isValidObjectId(vendorId) ? [{ vendor: new mongoose_1.default.Types.ObjectId(vendorId) }] : [])
            ]
        };
        const credits = await VendorCredit_1.default.find(vendorFilter).sort({ creditDate: -1, createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: credits.length, data: credits });
    }
    catch (error) {
        next(error);
    }
};
exports.getVendorCredits = getVendorCredits;
