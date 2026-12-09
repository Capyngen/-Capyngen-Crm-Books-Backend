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
exports.getCustomerPortalLink = exports.getCustomerCreditNotes = exports.getCustomerPayments = exports.getCustomerSalesOrders = exports.getCustomerQuotes = exports.getCustomerInvoices = exports.getCustomerSubscriptions = exports.getCustomerActivity = exports.getCustomerStatement = exports.getCustomerTransactions = exports.deleteCustomer = exports.updateCustomer = exports.getCustomerById = exports.findCustomerById = exports.getCustomers = exports.createCustomer = void 0;
const context_1 = require("../../../context");
const PostingEngine_1 = require("../../books/services/PostingEngine");
const Customer_1 = __importDefault(require("../models/Customer"));
const Invoice_1 = __importDefault(require("../models/Invoice"));
const Quote_1 = __importDefault(require("../models/Quote"));
const SalesOrder_1 = __importDefault(require("../models/SalesOrder"));
const PaymentReceived_1 = __importDefault(require("../models/PaymentReceived"));
const CreditNote_1 = __importDefault(require("../models/CreditNote"));
const mongoose_1 = __importDefault(require("mongoose"));
const RecurringInvoice_1 = __importDefault(require("../models/RecurringInvoice"));
const createCustomer = async (req, res, next) => {
    try {
        const orgId = req.org?._id || context_1.requestContext.getStore()?.orgId;
        const payload = {
            ...req.body, name: req.body.name || req.body.displayName || req.body.companyName || 'Unnamed Customer',
            companyId: orgId || req.body.companyId,
            orgId: orgId || req.body.orgId,
            createdBy: req.user?._id
        };
        const customer = await Customer_1.default.create(payload);
        if (customer.openingBalance && customer.openingBalance > 0 && orgId) {
            const payloadEvent = { customerId: customer._id.toString(), companyId: String(orgId), openingBalance: customer.openingBalance };
            await PostingEngine_1.PostingEngine.handleEvent('CUSTOMER_OPENING_BALANCE', payloadEvent);
        }
        res.status(201).json({ success: true, data: customer });
    }
    catch (error) {
        next(error);
    }
};
exports.createCustomer = createCustomer;
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const getCustomers = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const [customers, openInvoices, payments, creditNotes] = await Promise.all([
            Customer_1.default.find(tenantFilter).sort({ createdAt: -1 }).lean(),
            Invoice_1.default.find({
                ...tenantFilter,
                status: { $nin: ['Draft', 'Void', 'Paid'] }
            }).select('customer balanceDue total').lean(),
            PaymentReceived_1.default.find(tenantFilter).select('customer amount amountUsed unusedAmount invoices').lean(),
            CreditNote_1.default.find({ ...tenantFilter, status: { $nin: ['Draft', 'Void', 'Closed'] } }).select('customer remainingCredits total').lean()
        ]);
        const receivableMap = new Map();
        for (const inv of openInvoices) {
            const cId = String(inv.customer || '');
            if (!cId)
                continue;
            const due = Number(inv.balanceDue ?? inv.total ?? 0);
            if (due > 0)
                receivableMap.set(cId, (receivableMap.get(cId) || 0) + due);
        }
        const creditMap = new Map();
        for (const p of payments) {
            const cId = String(p.customer || '');
            if (!cId)
                continue;
            const used = p.amountUsed !== undefined
                ? Number(p.amountUsed)
                : (p.invoices || []).reduce((s, li) => s + Number(li.amountApplied || 0), 0);
            const unused = Math.max(0, Number(p.amount || 0) - used);
            if (unused > 0)
                creditMap.set(cId, (creditMap.get(cId) || 0) + unused);
        }
        for (const cn of creditNotes) {
            const cId = String(cn.customer || '');
            if (!cId)
                continue;
            const rem = Number(cn.remainingCredits ?? cn.total ?? 0);
            if (rem > 0)
                creditMap.set(cId, (creditMap.get(cId) || 0) + rem);
        }
        const enriched = customers.map((c) => {
            const cId = String(c._id);
            const opening = Number(c.openingBalance || 0);
            const outstanding = (receivableMap.get(cId) || 0) + opening;
            const unusedCredits = creditMap.get(cId) || 0;
            return {
                ...c,
                outstandingReceivable: outstanding,
                receivables: outstanding,
                unusedCredits
            };
        });
        res.status(200).json({ success: true, count: enriched.length, data: enriched });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomers = getCustomers;
const findCustomerById = async (customerId, extraFilter = {}) => {
    let customer = await Customer_1.default.findOne({ _id: customerId, ...extraFilter }).lean().catch(() => null);
    if (!customer && mongoose_1.default.isValidObjectId(customerId)) {
        const objId = new mongoose_1.default.Types.ObjectId(customerId);
        customer = (await mongoose_1.default.connection.collection('customers').findOne({ _id: objId, ...extraFilter })) ||
            (await mongoose_1.default.connection.collection('clientaccounts').findOne({ _id: objId, ...extraFilter }));
    }
    else if (!customer) {
        customer = (await mongoose_1.default.connection.collection('customers').findOne({ _id: customerId, ...extraFilter })) ||
            (await mongoose_1.default.connection.collection('clientaccounts').findOne({ _id: customerId, ...extraFilter }));
    }
    return customer;
};
exports.findCustomerById = findCustomerById;
const getCustomerById = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const customer = await (0, exports.findCustomerById)(String(req.params.id || ''), tenantFilter);
        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found' });
        }
        const cid = String(customer._id);
        const [openInvoices, payments, creditNotes] = await Promise.all([
            Invoice_1.default.find({ ...tenantFilter, customer: customer._id, status: { $nin: ['Draft', 'Void', 'Paid'] } }).select('balanceDue total').lean(),
            PaymentReceived_1.default.find({ ...tenantFilter, customer: customer._id }).select('amount amountUsed invoices').lean(),
            CreditNote_1.default.find({ ...tenantFilter, customer: customer._id, status: { $nin: ['Draft', 'Void', 'Closed'] } }).select('remainingCredits total').lean()
        ]);
        const invoiceDue = openInvoices.reduce((s, i) => s + Math.max(0, Number(i.balanceDue ?? i.total ?? 0)), 0);
        const unusedPayments = payments.reduce((s, p) => {
            const used = p.amountUsed !== undefined
                ? Number(p.amountUsed)
                : (p.invoices || []).reduce((acc, li) => acc + Number(li.amountApplied || 0), 0);
            return s + Math.max(0, Number(p.amount || 0) - used);
        }, 0);
        const openCredits = creditNotes.reduce((s, cn) => s + Math.max(0, Number(cn.remainingCredits ?? cn.total ?? 0)), 0);
        const outstanding = invoiceDue + Number(customer.openingBalance || 0);
        const enriched = {
            ...customer,
            id: cid,
            outstandingReceivable: outstanding,
            receivables: outstanding,
            unusedCredits: unusedPayments + openCredits
        };
        res.status(200).json({ success: true, data: enriched });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomerById = getCustomerById;
const updateCustomer = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        if (!req.body.name && req.body.displayName)
            req.body.name = req.body.displayName;
        const customer = await Customer_1.default.findOneAndUpdate(filter, req.body, { new: true, runValidators: true });
        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found' });
        }
        res.status(200).json({ success: true, data: customer });
    }
    catch (error) {
        next(error);
    }
};
exports.updateCustomer = updateCustomer;
const deleteCustomer = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        const customer = await Customer_1.default.findOneAndDelete(filter);
        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found' });
        }
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        next(error);
    }
};
exports.deleteCustomer = deleteCustomer;
const getCustomerTransactions = async (req, res, next) => {
    try {
        const orgId = req.org?._id || context_1.requestContext.getStore()?.orgId;
        const customerId = String(req.params.id || "");
        const customerFilter = {
            $or: [
                { customer: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customer: new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { 'customer._id': customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { customerId: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customerId: new mongoose_1.default.Types.ObjectId(customerId) }] : [])
            ]
        };
        const [invoices, quotes, salesOrders, paymentsReceived, creditNotes, subscriptions] = await Promise.all([
            Invoice_1.default.find(customerFilter).sort({ invoiceDate: -1, createdAt: -1 }).lean(),
            Quote_1.default.find(customerFilter).sort({ quoteDate: -1, createdAt: -1 }).lean(),
            SalesOrder_1.default.find(customerFilter).sort({ salesOrderDate: -1, createdAt: -1 }).lean(),
            PaymentReceived_1.default.find(customerFilter).sort({ paymentDate: -1, createdAt: -1 }).lean(),
            CreditNote_1.default.find(customerFilter).sort({ creditNoteDate: -1, createdAt: -1 }).lean(),
            RecurringInvoice_1.default.find(customerFilter).sort({ createdAt: -1 }).lean().catch(() => [])
        ]);
        res.status(200).json({
            success: true,
            data: {
                invoices,
                quotes,
                salesOrders,
                paymentsReceived,
                creditNotes,
                subscriptions
            }
        });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomerTransactions = getCustomerTransactions;
const getCustomerStatement = async (req, res, next) => {
    try {
        const customerId = String(req.params.id || "");
        const customer = await (0, exports.findCustomerById)(customerId);
        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found' });
        }
        const { startDate, endDate } = req.query;
        const start = startDate ? new Date(startDate) : new Date(0);
        const end = endDate ? new Date(endDate) : new Date();
        const customerFilter = {
            $or: [
                { customer: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customer: new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { 'customer._id': customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { customerId: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customerId: new mongoose_1.default.Types.ObjectId(customerId) }] : [])
            ]
        };
        const [invoices, payments, creditNotes] = await Promise.all([
            Invoice_1.default.find({ ...customerFilter, invoiceDate: { $gte: start, $lte: end }, status: { $ne: 'Draft' } }).lean(),
            PaymentReceived_1.default.find({ ...customerFilter, paymentDate: { $gte: start, $lte: end } }).lean(),
            CreditNote_1.default.find({ ...customerFilter, creditNoteDate: { $gte: start, $lte: end }, status: { $ne: 'Draft' } }).lean()
        ]);
        const openingBalance = Number(customer.openingBalance || 0);
        const statementLines = [];
        // Invoices are Debits (increase customer balance)
        invoices.forEach(inv => {
            statementLines.push({
                date: inv.invoiceDate || inv.createdAt,
                type: 'Invoice',
                reference: inv.invoiceNumber,
                details: `Invoice #${inv.invoiceNumber}`,
                debit: Number(inv.total || 0),
                credit: 0
            });
        });
        // Payments are Credits (decrease customer balance)
        payments.forEach(pmt => {
            statementLines.push({
                date: pmt.paymentDate || pmt.createdAt,
                type: 'Payment',
                reference: pmt.paymentNumber,
                details: `Payment Received #${pmt.paymentNumber} (${pmt.paymentMode || 'Cash'})`,
                debit: 0,
                credit: Number(pmt.amount || 0)
            });
        });
        // Credit notes are Credits (decrease customer balance)
        creditNotes.forEach(cn => {
            statementLines.push({
                date: cn.creditNoteDate || cn.createdAt,
                type: 'Credit Note',
                reference: cn.creditNoteNumber,
                details: `Credit Note #${cn.creditNoteNumber}`,
                debit: 0,
                credit: Number(cn.total || 0)
            });
        });
        // Sort chronologically
        statementLines.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        let runningBalance = openingBalance;
        let totalDebit = 0;
        let totalCredit = 0;
        const transactions = statementLines.map(line => {
            runningBalance = runningBalance + line.debit - line.credit;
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
                customer: {
                    id: customer._id,
                    name: customer.displayName || customer.name,
                    companyName: customer.companyName,
                    email: customer.email,
                    phone: customer.phone,
                    currency: customer.currency || 'USD',
                    billingAddress: customer.billingAddress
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
exports.getCustomerStatement = getCustomerStatement;
const getCustomerActivity = async (req, res, next) => {
    try {
        const customerId = String(req.params.id || "");
        const customer = await (0, exports.findCustomerById)(customerId);
        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found' });
        }
        const customerFilter = {
            $or: [
                { customer: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customer: new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { 'customer._id': customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { customerId: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customerId: new mongoose_1.default.Types.ObjectId(customerId) }] : [])
            ]
        };
        const [invoices, quotes, salesOrders, payments, creditNotes] = await Promise.all([
            Invoice_1.default.find(customerFilter).sort({ createdAt: -1, invoiceDate: -1 }).limit(20).lean(),
            Quote_1.default.find(customerFilter).sort({ createdAt: -1, quoteDate: -1 }).limit(10).lean(),
            SalesOrder_1.default.find(customerFilter).sort({ createdAt: -1, salesOrderDate: -1 }).limit(10).lean(),
            PaymentReceived_1.default.find(customerFilter).sort({ createdAt: -1, paymentDate: -1 }).limit(20).lean(),
            CreditNote_1.default.find(customerFilter).sort({ createdAt: -1, creditNoteDate: -1 }).limit(10).lean()
        ]);
        const activityList = [];
        // 1. Initial Creation Event
        activityList.push({
            id: `act-create-${customer._id}`,
            action: 'Created',
            type: 'create',
            title: 'Customer Profile Created',
            description: `Customer "${customer.displayName || customer.name}" was registered in the ERP.`,
            actorName: customer.createdByName || 'System / Staff',
            role: 'Staff',
            timestamp: customer.createdAt || new Date(),
            date: customer.createdAt || new Date(),
            status: customer.status || 'Active'
        });
        // 2. Invoices
        invoices.forEach(inv => {
            activityList.push({
                id: `act-inv-${inv._id}`,
                action: 'Invoice Generated',
                type: 'invoice',
                title: `Invoice #${inv.invoiceNumber} Generated`,
                description: `Billed total: ₹${(inv.total || 0).toLocaleString('en-IN')} (Status: ${inv.status || 'Sent'})`,
                referenceId: inv._id,
                referenceNumber: inv.invoiceNumber,
                actorName: 'Billing Engine',
                timestamp: inv.createdAt || inv.invoiceDate,
                date: inv.invoiceDate || inv.createdAt,
                status: inv.status
            });
        });
        // 3. Payments
        payments.forEach(pmt => {
            activityList.push({
                id: `act-pmt-${pmt._id}`,
                action: 'Payment Received',
                type: 'payment',
                title: `Payment Received #${pmt.paymentNumber}`,
                description: `Received ₹${(pmt.amount || 0).toLocaleString('en-IN')} via ${pmt.paymentMode || 'Bank Transfer'}`,
                referenceId: pmt._id,
                referenceNumber: pmt.paymentNumber,
                actorName: 'Accounts Team',
                timestamp: pmt.createdAt || pmt.paymentDate,
                date: pmt.paymentDate || pmt.createdAt,
                status: 'Processed'
            });
        });
        // 4. Sales Orders
        salesOrders.forEach(so => {
            activityList.push({
                id: `act-so-${so._id}`,
                action: 'Sales Order Placed',
                type: 'sales_order',
                title: `Order #${so.salesOrderNumber} Placed`,
                description: `Order amount: ₹${(so.total || 0).toLocaleString('en-IN')} (Fulfillment: ${so.fulfillmentStatus || 'Pending'})`,
                referenceId: so._id,
                referenceNumber: so.salesOrderNumber,
                actorName: 'Sales Department',
                timestamp: so.createdAt || so.salesOrderDate,
                date: so.salesOrderDate || so.createdAt,
                status: so.status
            });
        });
        // 5. Quotes
        quotes.forEach(qt => {
            activityList.push({
                id: `act-qt-${qt._id}`,
                action: 'Quote Issued',
                type: 'quote',
                title: `Quote #${qt.quoteNumber} Issued`,
                description: `Estimate amount: ₹${(qt.total || 0).toLocaleString('en-IN')}`,
                referenceId: qt._id,
                referenceNumber: qt.quoteNumber,
                actorName: 'Sales Department',
                timestamp: qt.createdAt || qt.quoteDate,
                date: qt.quoteDate || qt.createdAt,
                status: qt.status
            });
        });
        // 6. Credit Notes
        creditNotes.forEach(cn => {
            activityList.push({
                id: `act-cn-${cn._id}`,
                action: 'Credit Note Issued',
                type: 'credit_note',
                title: `Credit Note #${cn.creditNoteNumber}`,
                description: `Credit allowance of ₹${(cn.total || 0).toLocaleString('en-IN')}`,
                referenceId: cn._id,
                referenceNumber: cn.creditNoteNumber,
                actorName: 'Accounts Team',
                timestamp: cn.createdAt || cn.creditNoteDate,
                date: cn.creditNoteDate || cn.createdAt,
                status: cn.status
            });
        });
        // Sort chronologically descending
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
exports.getCustomerActivity = getCustomerActivity;
const getCustomerSubscriptions = async (req, res, next) => {
    try {
        const customerId = String(req.params.id || "");
        const customerFilter = {
            $or: [
                { customer: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customer: new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { 'customer._id': customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { customerId: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customerId: new mongoose_1.default.Types.ObjectId(customerId) }] : [])
            ]
        };
        const subs = await RecurringInvoice_1.default.find(customerFilter).sort({ createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: subs.length, data: subs });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomerSubscriptions = getCustomerSubscriptions;
const getCustomerInvoices = async (req, res, next) => {
    try {
        const customerId = String(req.params.id || "");
        const customerFilter = {
            $or: [
                { customer: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customer: new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { 'customer._id': customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { customerId: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customerId: new mongoose_1.default.Types.ObjectId(customerId) }] : [])
            ]
        };
        const invoices = await Invoice_1.default.find(customerFilter).sort({ invoiceDate: -1, createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: invoices.length, data: invoices });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomerInvoices = getCustomerInvoices;
const getCustomerQuotes = async (req, res, next) => {
    try {
        const customerId = String(req.params.id || "");
        const customerFilter = {
            $or: [
                { customer: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customer: new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { 'customer._id': customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { customerId: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customerId: new mongoose_1.default.Types.ObjectId(customerId) }] : [])
            ]
        };
        const quotes = await Quote_1.default.find(customerFilter).sort({ quoteDate: -1, createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: quotes.length, data: quotes });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomerQuotes = getCustomerQuotes;
const getCustomerSalesOrders = async (req, res, next) => {
    try {
        const customerId = String(req.params.id || "");
        const customerFilter = {
            $or: [
                { customer: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customer: new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { 'customer._id': customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { customerId: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customerId: new mongoose_1.default.Types.ObjectId(customerId) }] : [])
            ]
        };
        const orders = await SalesOrder_1.default.find(customerFilter).sort({ salesOrderDate: -1, createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: orders.length, data: orders });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomerSalesOrders = getCustomerSalesOrders;
const getCustomerPayments = async (req, res, next) => {
    try {
        const customerId = String(req.params.id || "");
        const customerFilter = {
            $or: [
                { customer: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customer: new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { 'customer._id': customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { customerId: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customerId: new mongoose_1.default.Types.ObjectId(customerId) }] : [])
            ]
        };
        const payments = await PaymentReceived_1.default.find(customerFilter).sort({ paymentDate: -1, createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: payments.length, data: payments });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomerPayments = getCustomerPayments;
const getCustomerCreditNotes = async (req, res, next) => {
    try {
        const customerId = String(req.params.id || "");
        const customerFilter = {
            $or: [
                { customer: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customer: new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { 'customer._id': customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose_1.default.Types.ObjectId(customerId) }] : []),
                { customerId: customerId },
                ...(mongoose_1.default.isValidObjectId(customerId) ? [{ customerId: new mongoose_1.default.Types.ObjectId(customerId) }] : [])
            ]
        };
        const notes = await CreditNote_1.default.find(customerFilter).sort({ creditNoteDate: -1, createdAt: -1 }).lean();
        res.status(200).json({ success: true, count: notes.length, data: notes });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomerCreditNotes = getCustomerCreditNotes;
const getCustomerPortalLink = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const customer = await (0, exports.findCustomerById)(String(req.params.id || ''), tenantFilter);
        if (!customer)
            return res.status(404).json({ success: false, message: 'Customer not found' });
        const { CustomerPortalService } = await Promise.resolve().then(() => __importStar(require('../services/CustomerPortalService')));
        const host = req.headers.origin || (req.get('host') ? `${req.protocol}://${req.get('host')}` : process.env.FRONTEND_URL || '');
        const link = await CustomerPortalService.generateSecurePortalLink(customer._id.toString(), tenantFilter, host);
        res.status(200).json({ success: true, link, url: link });
    }
    catch (error) {
        next(error);
    }
};
exports.getCustomerPortalLink = getCustomerPortalLink;
