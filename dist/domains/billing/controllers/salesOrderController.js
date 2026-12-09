"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.convertToInvoice = exports.convertToDeliveryChallan = exports.fulfillSalesOrder = exports.deleteSalesOrder = exports.updateSalesOrder = exports.getSalesOrderById = exports.getSalesOrders = exports.createSalesOrder = void 0;
const SalesOrder_1 = __importDefault(require("../models/SalesOrder"));
const Invoice_1 = __importDefault(require("../models/Invoice"));
const DeliveryChallan_1 = __importDefault(require("../../inventory/models/DeliveryChallan"));
const CustomerBalanceService_1 = require("../services/CustomerBalanceService");
const SalesOrderFulfillmentService_1 = require("../services/SalesOrderFulfillmentService");
const ApprovalWorkflowService_1 = require("../../../core/services/ApprovalWorkflowService");
const PostingEngine_1 = require("../../books/services/PostingEngine");
const Item_1 = __importDefault(require("../../inventory/models/Item"));
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const WebhookDispatcherService_1 = require("../services/WebhookDispatcherService");
const createSalesOrder = async (req, res, next) => {
    try {
        const { orgId, user, userId, userRole, roleId } = await ApprovalWorkflowService_1.ApprovalWorkflowService.resolveUserContext(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        let salesOrderNumber = req.body.salesOrderNumber;
        if (!salesOrderNumber) {
            let nextNum = (await SalesOrder_1.default.countDocuments((0, tenantFilter_1.buildTenantFilter)(orgId))) + 1;
            let isUnique = false;
            while (!isUnique) {
                salesOrderNumber = `SO-${String(nextNum).padStart(5, '0')}`;
                const exists = await SalesOrder_1.default.findOne({ salesOrderNumber, $or: [{ orgId }, { companyId: orgId }] });
                if (exists) {
                    nextNum++;
                }
                else {
                    isUnique = true;
                }
            }
        }
        // ERP Credit Limit Validation
        if (req.body.customer) {
            const total = req.body.total || 0;
            const creditCheck = await CustomerBalanceService_1.CustomerBalanceService.validateCreditLimit(req.body.customer, total);
            if (!creditCheck.allowed) {
                return res.status(400).json({
                    success: false,
                    message: `Credit Limit Exceeded! Transaction ${total}, Limit ${creditCheck.limit}, Available ${creditCheck.remaining}.`
                });
            }
        }
        const requestedStatus = req.body.status || 'Confirmed';
        let finalStatus = requestedStatus;
        let finalApprovalStatus = 'Approved';
        if (requestedStatus === 'Draft') {
            finalStatus = 'Draft';
            finalApprovalStatus = 'Draft';
        }
        else {
            const evalResult = await ApprovalWorkflowService_1.ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'sales_orders', Number(req.body.total || 0), user, userRole);
            if (evalResult.requiresApproval) {
                finalStatus = 'Draft';
                finalApprovalStatus = 'Pending';
            }
            else {
                finalStatus = 'Confirmed';
                finalApprovalStatus = 'Approved';
            }
        }
        const salesOrder = await SalesOrder_1.default.create({
            ...req.body,
            salesOrderNumber,
            status: finalStatus,
            approvalStatus: finalApprovalStatus,
            companyId: orgId,
            orgId,
            createdBy: userId
        });
        if (finalApprovalStatus === 'Pending') {
            await ApprovalWorkflowService_1.ApprovalWorkflowService.submitForApproval({
                orgId,
                module: 'sales_orders',
                documentId: salesOrder._id.toString(),
                documentNumber: salesOrderNumber,
                amount: Number(req.body.total || 0),
                customerOrVendorName: req.body.customerName || 'Customer',
                requestedBy: userId || 'system',
                requestedByName: user?.displayName || user?.name || user?.email,
                creatorRoleId: roleId
            });
        }
        else if (finalStatus === 'Confirmed') {
            // Increment committed stock
            if (salesOrder.items && Array.isArray(salesOrder.items)) {
                for (const line of salesOrder.items) {
                    if (line.item) {
                        const qty = Number(line.quantity || 0);
                        await Item_1.default.findByIdAndUpdate(line.item, {
                            $inc: { committedStock: qty }
                        });
                    }
                }
            }
        }
        const populated = await SalesOrder_1.default.findById(salesOrder._id).populate('customer').populate('items.item');
        res.status(201).json({ success: true, data: populated });
    }
    catch (error) {
        next(error);
    }
};
exports.createSalesOrder = createSalesOrder;
const getSalesOrders = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const salesOrders = await SalesOrder_1.default.find(tenantFilter)
            .populate('customer')
            .populate('items.item')
            .sort({ createdAt: -1 });
        res.status(200).json({ success: true, data: salesOrders });
    }
    catch (error) {
        next(error);
    }
};
exports.getSalesOrders = getSalesOrders;
const getSalesOrderById = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        const salesOrder = await SalesOrder_1.default.findOne(filter)
            .populate('customer')
            .populate('items.item');
        if (!salesOrder) {
            return res.status(404).json({ success: false, message: 'Sales Order not found' });
        }
        res.status(200).json({ success: true, data: salesOrder });
    }
    catch (error) {
        next(error);
    }
};
exports.getSalesOrderById = getSalesOrderById;
const updateSalesOrder = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        const salesOrder = await SalesOrder_1.default.findOneAndUpdate(filter, req.body, {
            new: true,
            runValidators: true
        }).populate('customer').populate('items.item');
        if (!salesOrder) {
            return res.status(404).json({ success: false, message: 'Sales Order not found' });
        }
        res.status(200).json({ success: true, data: salesOrder });
    }
    catch (error) {
        next(error);
    }
};
exports.updateSalesOrder = updateSalesOrder;
const deleteSalesOrder = async (req, res, next) => {
    try {
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(req);
        const filter = Object.keys(tenantFilter).length > 0
            ? { _id: req.params.id, ...tenantFilter }
            : { _id: req.params.id };
        const salesOrder = await SalesOrder_1.default.findOneAndDelete(filter);
        if (!salesOrder) {
            return res.status(404).json({ success: false, message: 'Sales Order not found' });
        }
        res.status(200).json({ success: true, data: {} });
    }
    catch (error) {
        next(error);
    }
};
exports.deleteSalesOrder = deleteSalesOrder;
const fulfillSalesOrder = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { items } = req.body;
        const userId = req.user?._id || 'system';
        const result = await SalesOrderFulfillmentService_1.SalesOrderFulfillmentService.fulfill(id, items, userId);
        res.status(200).json({ success: true, data: result });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};
exports.fulfillSalesOrder = fulfillSalesOrder;
const convertToDeliveryChallan = async (req, res, next) => {
    try {
        const { orgId, user, userId } = await ApprovalWorkflowService_1.ApprovalWorkflowService.resolveUserContext(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const so = await SalesOrder_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId));
        if (!so)
            return res.status(404).json({ success: false, message: 'Sales Order not found' });
        let nextNum = (await DeliveryChallan_1.default.countDocuments({ $or: [{ orgId }, { companyId: orgId }] })) + 1;
        let challanNumber = `DC-${String(nextNum).padStart(5, '0')}`;
        while (await DeliveryChallan_1.default.findOne({ challanNumber, $or: [{ orgId }, { companyId: orgId }] })) {
            nextNum++;
            challanNumber = `DC-${String(nextNum).padStart(5, '0')}`;
        }
        const dcItems = (so.items || []).map(item => ({
            item: item.item,
            description: item.description,
            quantity: item.quantity,
            rate: item.rate,
            amount: item.amount
        }));
        const dc = await DeliveryChallan_1.default.create({
            orgId,
            companyId: orgId,
            challanNumber,
            customer: so.customer,
            salesOrderId: so._id,
            referenceNumber: so.salesOrderNumber,
            challanDate: new Date(),
            items: dcItems,
            subTotal: so.subTotal,
            discountType: so.discountType,
            discountValue: so.discountValue,
            discount: so.discount,
            total: so.total,
            notes: so.notes,
            terms: so.terms,
            status: 'Delivered',
            approvalStatus: 'Approved',
            createdBy: userId
        });
        // Physical stock deduction & release committed stock (tenant scoped)
        const soFilter = (0, tenantFilter_1.buildTenantFilter)(orgId);
        for (const line of dcItems) {
            if (line.item) {
                const qty = Number(line.quantity || 0);
                await Item_1.default.findOneAndUpdate({ _id: line.item, ...soFilter }, { $inc: { stock: -qty, currentStock: -qty, stockQuantity: -qty, stockOnHand: -qty, committedStock: -qty } });
            }
        }
        // Post COGS GL entry
        await PostingEngine_1.PostingEngine.handleEvent('DELIVERY_CHALLAN_ISSUED', {
            challanId: dc._id.toString(),
            companyId: orgId,
            total: dc.total || 0,
            challanDate: dc.challanDate
        });
        const populated = await DeliveryChallan_1.default.findById(dc._id).populate('customer').populate('items.item');
        res.status(201).json({ success: true, data: populated || dc });
    }
    catch (error) {
        next(error);
    }
};
exports.convertToDeliveryChallan = convertToDeliveryChallan;
const convertToInvoice = async (req, res, next) => {
    try {
        const { orgId, user, userId } = await ApprovalWorkflowService_1.ApprovalWorkflowService.resolveUserContext(req);
        if (!orgId)
            return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
        const so = await SalesOrder_1.default.findOne((0, tenantFilter_1.scopedIdFilter)(String(req.params.id), orgId));
        if (!so)
            return res.status(404).json({ success: false, message: 'Sales Order not found' });
        let nextNum = (await Invoice_1.default.countDocuments({ $or: [{ orgId }, { companyId: orgId }] })) + 1;
        let invoiceNumber = `INV-${String(nextNum).padStart(5, '0')}`;
        while (await Invoice_1.default.findOne({ invoiceNumber, $or: [{ orgId }, { companyId: orgId }] })) {
            nextNum++;
            invoiceNumber = `INV-${String(nextNum).padStart(5, '0')}`;
        }
        const invItems = (so.items || []).map(item => ({
            item: item.item,
            description: item.description,
            quantity: item.quantity,
            rate: item.rate,
            amount: item.amount
        }));
        const invoice = await Invoice_1.default.create({
            orgId,
            companyId: orgId,
            invoiceNumber,
            customer: so.customer,
            salesOrderId: so._id,
            referenceNumber: so.salesOrderNumber,
            invoiceDate: new Date(),
            items: invItems,
            subTotal: so.subTotal,
            discountType: so.discountType,
            discountValue: so.discountValue,
            discount: so.discount,
            taxTotal: so.taxTotal,
            total: so.total,
            balanceDue: so.total,
            notes: so.notes,
            terms: so.terms,
            status: 'Open',
            approvalStatus: 'Approved',
            postingStatus: 'Posted',
            crmClientId: so.crmClientId,
            crmDealId: so.crmDealId,
            source: so.crmDealId ? 'crm' : (so.source || 'direct'),
            createdBy: userId
        });
        so.status = 'Invoiced';
        await so.save();
        WebhookDispatcherService_1.WebhookDispatcherService.dispatchBillingEvent(orgId, 'invoice.created', {
            crmClientId: invoice.crmClientId || so.crmClientId,
            crmDealId: invoice.crmDealId || so.crmDealId,
            customerId: invoice.customer?.toString(),
            invoiceNumber: invoice.invoiceNumber,
            number: invoice.invoiceNumber,
            total: invoice.total,
            currency: invoice.currency || 'INR',
            status: invoice.status
        }, { domain: 'billing', entityId: invoice._id.toString() }).catch(() => { });
        // GL Posting
        await PostingEngine_1.PostingEngine.handleEvent('INVOICE_APPROVED', {
            invoiceId: invoice._id.toString(),
            companyId: orgId,
            customerId: invoice.customer?.toString(),
            subTotal: invoice.subTotal || 0,
            taxTotal: invoice.taxTotal || 0,
            grandTotal: invoice.total || 0,
            invoiceDate: invoice.invoiceDate,
            invoiceNumber: invoice.invoiceNumber
        });
        const populated = await Invoice_1.default.findById(invoice._id).populate('customer').populate('items.item');
        res.status(201).json({ success: true, data: populated || invoice });
    }
    catch (error) {
        next(error);
    }
};
exports.convertToInvoice = convertToInvoice;
