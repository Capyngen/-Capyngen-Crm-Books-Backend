"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDocumentEmailHandler = exports.dispatchDocumentByEmail = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Invoice_1 = __importDefault(require("../models/Invoice"));
const Quote_1 = __importDefault(require("../models/Quote"));
const SalesOrder_1 = __importDefault(require("../models/SalesOrder"));
const CreditNote_1 = __importDefault(require("../models/CreditNote"));
const PaymentReceived_1 = __importDefault(require("../models/PaymentReceived"));
const RecurringInvoice_1 = __importDefault(require("../models/RecurringInvoice"));
const Customer_1 = __importDefault(require("../models/Customer"));
const PurchaseOrder_1 = __importDefault(require("../../inventory/models/PurchaseOrder"));
const DeliveryChallan_1 = __importDefault(require("../../inventory/models/DeliveryChallan"));
const Bill_1 = __importDefault(require("../../inventory/models/Bill"));
const Vendor_1 = __importDefault(require("../../inventory/models/Vendor"));
const PaymentMade_1 = __importDefault(require("../../books/models/PaymentMade"));
const emailService_1 = require("../../../core/services/emailService");
const NotificationService_1 = require("../../../core/services/NotificationService");
const PostingEngine_1 = require("../../books/services/PostingEngine");
const WebhookDispatcherService_1 = require("../services/WebhookDispatcherService");
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
const mapItems = (items = []) => items.map((li) => ({
    name: li.item?.name || li.itemId?.name || li.itemDetails || li.description || 'Line Item',
    quantity: Number(li.quantity ?? 1),
    rate: Number(li.rate ?? 0),
    amount: Number(li.amount ?? 0),
}));
const pickPartyEmail = (party, explicitTo) => {
    if (explicitTo && explicitTo.trim())
        return explicitTo.trim();
    if (party?.email && String(party.email).includes('@'))
        return String(party.email).trim();
    const primaryContact = Array.isArray(party?.contactPersons)
        ? party.contactPersons.find((c) => c?.isPrimary && c?.email) || party.contactPersons.find((c) => c?.email)
        : null;
    return primaryContact?.email ? String(primaryContact.email).trim() : '';
};
/**
 * Unified, SMTP-safe document email dispatcher.
 * CRITICAL INVARIANT: Document status ('Sent' / 'Issued' / 'Open'), dispatchStatus,
 * remittance flags, GL ledger posting, and CRM webhooks ONLY advance when SMTP succeeds.
 * If SMTP fails, returns HTTP 502 with zero state mutation so records never mismatch reality.
 */
const dispatchDocumentByEmail = async (kind, req, res) => {
    try {
        const orgId = (0, tenantFilter_1.resolveStrictOrgId)(req);
        if (!orgId) {
            return res.status(401).json({ success: false, message: 'Unauthorized: Organization context missing' });
        }
        const tenantFilter = (0, tenantFilter_1.buildTenantFilter)(orgId);
        const id = String(req.params.id || '');
        if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid document ID' });
        }
        const customTo = typeof req.body?.to === 'string' ? req.body.to : undefined;
        const customCc = typeof req.body?.cc === 'string' && req.body.cc.trim() ? req.body.cc.trim() : undefined;
        const customSubject = typeof req.body?.subject === 'string' ? req.body.subject : undefined;
        const customNote = typeof req.body?.message === 'string' ? req.body.message : typeof req.body?.note === 'string' ? req.body.note : undefined;
        let doc = null;
        let recipientEmail = '';
        let recipientName = '';
        let docTitle = '';
        let docNumber = '';
        let docDate;
        let dueDate;
        let statusLabel = '';
        let totalAmount;
        let balanceDue;
        let currency = 'INR';
        let items = [];
        let extraFields = [];
        let moduleLink = '';
        if (kind === 'invoice') {
            doc = await Invoice_1.default.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
            if (!doc)
                return res.status(404).json({ success: false, message: 'Invoice not found' });
            const cust = doc.customer;
            recipientEmail = pickPartyEmail(cust, customTo);
            recipientName = cust?.displayName || cust?.name || 'Valued Customer';
            docTitle = 'Tax Invoice';
            docNumber = doc.invoiceNumber;
            docDate = doc.invoiceDate;
            dueDate = doc.dueDate;
            statusLabel = doc.status === 'Draft' ? 'Sent' : doc.status;
            totalAmount = Number(doc.total || 0);
            balanceDue = Number(doc.balanceDue ?? doc.total ?? 0);
            currency = doc.currency || 'INR';
            items = mapItems(doc.items);
            moduleLink = `/books/sales/invoices/${doc._id}`;
        }
        else if (kind === 'quote') {
            doc = await Quote_1.default.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
            if (!doc)
                return res.status(404).json({ success: false, message: 'Quote not found' });
            const cust = doc.customer;
            recipientEmail = pickPartyEmail(cust, customTo);
            recipientName = cust?.displayName || cust?.name || 'Valued Customer';
            docTitle = 'Quote / Estimate';
            docNumber = doc.quoteNumber;
            docDate = doc.quoteDate;
            dueDate = doc.expiryDate;
            statusLabel = doc.status === 'Draft' ? 'Sent' : doc.status;
            totalAmount = Number(doc.total || 0);
            currency = doc.currency || 'INR';
            items = mapItems(doc.items);
            moduleLink = `/books/sales/quotes/${doc._id}`;
        }
        else if (kind === 'sales_order') {
            doc = await SalesOrder_1.default.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
            if (!doc)
                return res.status(404).json({ success: false, message: 'Sales Order not found' });
            const cust = doc.customer;
            recipientEmail = pickPartyEmail(cust, customTo);
            recipientName = cust?.displayName || cust?.name || 'Valued Customer';
            docTitle = 'Sales Order';
            docNumber = doc.salesOrderNumber;
            docDate = doc.salesOrderDate;
            dueDate = doc.expectedShipmentDate;
            statusLabel = doc.status === 'Draft' ? 'Confirmed' : doc.status;
            totalAmount = Number(doc.total || 0);
            items = mapItems(doc.items);
            moduleLink = `/books/sales/sales-orders/${doc._id}`;
        }
        else if (kind === 'purchase_order') {
            doc = await PurchaseOrder_1.default.findOne({ _id: id, ...tenantFilter }).populate('vendorId').populate('lineItems.itemId');
            if (!doc)
                return res.status(404).json({ success: false, message: 'Purchase Order not found' });
            const vend = doc.vendorId;
            recipientEmail = pickPartyEmail(vend, customTo);
            recipientName = vend?.displayName || vend?.companyName || vend?.name || 'Vendor Partner';
            docTitle = 'Purchase Order';
            docNumber = doc.poNumber;
            docDate = doc.orderDate;
            dueDate = doc.deliveryDate;
            statusLabel = doc.status === 'Draft' ? 'Issued' : doc.status;
            totalAmount = Number(doc.totalAmount ?? doc.total ?? 0);
            items = mapItems(doc.lineItems);
            moduleLink = `/books/purchases/purchase-orders/${doc._id}`;
        }
        else if (kind === 'credit_note') {
            doc = await CreditNote_1.default.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
            if (!doc)
                return res.status(404).json({ success: false, message: 'Credit Note not found' });
            const cust = doc.customer;
            recipientEmail = pickPartyEmail(cust, customTo);
            recipientName = cust?.displayName || cust?.name || 'Valued Customer';
            docTitle = 'Credit Note';
            docNumber = doc.creditNoteNumber;
            docDate = doc.creditNoteDate;
            statusLabel = doc.status === 'Draft' ? 'Open' : doc.status;
            totalAmount = Number(doc.total || 0);
            currency = doc.currency || 'INR';
            items = mapItems(doc.items);
            moduleLink = `/books/sales/credit-notes/${doc._id}`;
        }
        else if (kind === 'delivery_challan') {
            doc = await DeliveryChallan_1.default.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
            if (!doc)
                return res.status(404).json({ success: false, message: 'Delivery Challan not found' });
            const cust = doc.customer;
            recipientEmail = pickPartyEmail(cust, customTo);
            recipientName = cust?.displayName || cust?.name || 'Valued Customer';
            docTitle = 'Delivery Challan';
            docNumber = doc.challanNumber;
            docDate = doc.challanDate;
            statusLabel = doc.status === 'Draft' ? 'Open' : doc.status;
            totalAmount = Number(doc.total || 0);
            items = mapItems(doc.items);
            if (doc.courierName)
                extraFields.push({ label: 'Courier', value: doc.courierName });
            if (doc.trackingNumber)
                extraFields.push({ label: 'Tracking #', value: doc.trackingNumber });
            moduleLink = `/books/sales/delivery-challans/${doc._id}`;
        }
        else if (kind === 'payment_received') {
            doc = await PaymentReceived_1.default.findOne({ _id: id, ...tenantFilter }).populate('customer');
            if (!doc)
                return res.status(404).json({ success: false, message: 'Payment Receipt not found' });
            const cust = doc.customer;
            recipientEmail = pickPartyEmail(cust, customTo);
            recipientName = cust?.displayName || cust?.name || 'Valued Customer';
            docTitle = 'Payment Receipt';
            docNumber = doc.paymentNumber;
            docDate = doc.paymentDate;
            statusLabel = doc.status || 'Received';
            totalAmount = Number(doc.amount || 0);
            extraFields.push({ label: 'Payment Mode', value: String(doc.paymentMode || 'Bank Transfer') });
            if (doc.referenceNumber)
                extraFields.push({ label: 'Reference #', value: String(doc.referenceNumber) });
            moduleLink = `/books/sales/payments-received/${doc._id}`;
        }
        else if (kind === 'payment_made') {
            doc = await PaymentMade_1.default.findOne({ _id: id, ...tenantFilter }).populate('vendorId');
            if (!doc)
                return res.status(404).json({ success: false, message: 'Payment Made not found' });
            const vend = doc.vendorId;
            recipientEmail = pickPartyEmail(vend, customTo);
            recipientName = vend?.displayName || vend?.companyName || vend?.name || 'Vendor Partner';
            docTitle = 'Remittance Advice';
            docNumber = doc.paymentNumber;
            docDate = doc.paymentDate;
            statusLabel = 'Paid / Remitted';
            totalAmount = Number(doc.amount || 0);
            extraFields.push({ label: 'Payment Mode', value: String(doc.paymentMode || 'Bank Transfer') });
            if (doc.referenceNumber)
                extraFields.push({ label: 'Reference #', value: String(doc.referenceNumber) });
            moduleLink = `/books/purchases/payments-made/${doc._id}`;
        }
        else if (kind === 'recurring_invoice') {
            doc = await RecurringInvoice_1.default.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
            if (!doc)
                return res.status(404).json({ success: false, message: 'Subscription / Recurring Invoice not found' });
            const cust = doc.customer;
            recipientEmail = pickPartyEmail(cust, customTo);
            recipientName = cust?.displayName || cust?.name || 'Valued Customer';
            docTitle = 'Subscription Summary';
            docNumber = doc.profileName || String(doc._id).slice(-6);
            docDate = doc.startsOn || doc.createdAt;
            dueDate = doc.nextBillingDate;
            statusLabel = doc.status || 'Active';
            totalAmount = Number(doc.total || 0);
            items = mapItems(doc.items);
            extraFields.push({ label: 'Billing Frequency', value: String(doc.repeatEvery || 'Monthly') });
            moduleLink = `/billing/sales/subscriptions/${doc._id}`;
        }
        else if (kind === 'customer_statement') {
            doc = await Customer_1.default.findOne({ _id: id, ...tenantFilter });
            if (!doc)
                return res.status(404).json({ success: false, message: 'Customer not found' });
            recipientEmail = pickPartyEmail(doc, customTo);
            recipientName = doc.displayName || doc.name || 'Valued Customer';
            const invs = await Invoice_1.default.find({ ...tenantFilter, customer: doc._id, status: { $ne: 'Void' } })
                .sort({ invoiceDate: -1 })
                .limit(20)
                .lean();
            const totalBilled = invs.reduce((s, i) => s + Number(i.total || 0), 0);
            const totalBalance = invs.reduce((s, i) => s + Number(i.balanceDue ?? i.total ?? 0), 0);
            docTitle = 'Statement of Account';
            docNumber = `STMT-${String(doc._id).slice(-6).toUpperCase()}`;
            docDate = new Date();
            totalAmount = totalBilled;
            balanceDue = totalBalance;
            currency = doc.currency || 'INR';
            items = invs.map((i) => ({
                name: `${i.invoiceNumber} (${new Date(i.invoiceDate).toLocaleDateString('en-IN')})`,
                quantity: 1,
                rate: Number(i.total || 0),
                amount: Number(i.balanceDue ?? i.total ?? 0),
            }));
            moduleLink = `/books/sales/customers/${doc._id}`;
        }
        else if (kind === 'vendor_statement') {
            doc = await Vendor_1.default.findOne({ _id: id, ...tenantFilter });
            if (!doc)
                return res.status(404).json({ success: false, message: 'Vendor not found' });
            recipientEmail = pickPartyEmail(doc, customTo);
            recipientName = doc.displayName || doc.companyName || doc.name || 'Vendor Partner';
            const bills = await Bill_1.default.find({ ...tenantFilter, vendorId: doc._id, status: { $ne: 'Void' } })
                .sort({ billDate: -1 })
                .limit(20)
                .lean();
            const totalBilled = bills.reduce((s, b) => s + Number(b.totalAmount ?? b.total ?? 0), 0);
            const totalBalance = bills.reduce((s, b) => s + Number(b.balanceDue ?? b.totalAmount ?? b.total ?? 0), 0);
            docTitle = 'Vendor Statement';
            docNumber = `VSTMT-${String(doc._id).slice(-6).toUpperCase()}`;
            docDate = new Date();
            totalAmount = totalBilled;
            balanceDue = totalBalance;
            items = bills.map((b) => ({
                name: `${b.billNumber || 'BILL'} (${new Date(b.billDate || b.createdAt).toLocaleDateString('en-IN')})`,
                quantity: 1,
                rate: Number(b.totalAmount ?? b.total ?? 0),
                amount: Number(b.balanceDue ?? b.totalAmount ?? b.total ?? 0),
            }));
            moduleLink = `/books/purchases/vendors/${doc._id}`;
        }
        if (!recipientEmail) {
            return res.status(400).json({
                success: false,
                message: 'Recipient email address is required (none found on customer/vendor profile). Document status was not changed.',
            });
        }
        // STEP 1: Dispatch actual SMTP email FIRST.
        const smtpResult = await emailService_1.emailService.sendDocumentEmail({
            to: recipientEmail,
            cc: customCc,
            recipientName,
            docTitle,
            docNumber,
            docDate,
            dueDate,
            statusLabel,
            totalAmount,
            balanceDue,
            currency,
            orgId,
            subject: customSubject,
            customNote,
            extraFields,
            items,
        });
        // STEP 2: Strict fail-safe — NEVER mark document 'Sent' / 'Issued' / 'Remitted' if SMTP fails!
        if (!smtpResult.success) {
            NotificationService_1.NotificationService.notifyAdmins({
                orgId,
                type: 'email_failed',
                title: `Email Failed: ${docTitle} #${docNumber}`,
                message: `Could not email ${docTitle} #${docNumber} to ${recipientEmail}. Status remained unchanged (${doc.status || 'unchanged'}). Reason: ${smtpResult.error}`,
                module: kind,
                entityId: String(doc._id),
                entityNumber: docNumber,
                link: moduleLink,
            }).catch(() => { });
            return res.status(502).json({
                success: false,
                code: 'SMTP_SEND_FAILED',
                message: `Email delivery failed (${smtpResult.error || 'SMTP error'}). ${docTitle} status was NOT changed so your records stay accurate.`,
                data: { code: 'SMTP_SEND_FAILED', statusPreserved: doc.status || null },
            });
        }
        // STEP 3: SMTP succeeded — dynamically advance document status + ledger/webhooks cleanly
        const wasDraft = doc.status === 'Draft';
        if (kind === 'invoice') {
            if (wasDraft)
                doc.status = 'Sent';
            doc.dispatchStatus = 'Sent';
            doc.set('emailedAt', new Date(), { strict: false });
            doc.set('emailMessageId', smtpResult.messageId, { strict: false });
            await doc.save();
            if (wasDraft) {
                try {
                    await PostingEngine_1.PostingEngine.handleEvent('INVOICE_APPROVED', {
                        invoiceId: doc._id.toString(),
                        companyId: orgId,
                        customerId: doc.customer?._id?.toString() || doc.customer?.toString(),
                        subTotal: doc.subTotal || 0,
                        taxTotal: doc.taxTotal || 0,
                        grandTotal: doc.total || 0,
                        invoiceDate: doc.invoiceDate,
                        invoiceNumber: doc.invoiceNumber,
                    });
                }
                catch (postErr) {
                    console.error('[EmailDispatch] Invoice GL post error:', postErr);
                }
                WebhookDispatcherService_1.WebhookDispatcherService.dispatchBillingEvent(orgId, 'invoice.created', {
                    crmClientId: doc.crmClientId,
                    crmDealId: doc.crmDealId,
                    customerId: doc.customer?._id?.toString() || doc.customer?.toString(),
                    invoiceNumber: doc.invoiceNumber,
                    number: doc.invoiceNumber,
                    total: doc.total,
                    currency: doc.currency || 'INR',
                    status: doc.status,
                }, { domain: 'billing', entityId: doc._id.toString() }).catch(() => { });
            }
        }
        else if (kind === 'quote') {
            if (wasDraft)
                doc.status = 'Sent';
            doc.set('emailedAt', new Date(), { strict: false });
            doc.set('emailMessageId', smtpResult.messageId, { strict: false });
            await doc.save();
        }
        else if (kind === 'sales_order') {
            if (wasDraft)
                doc.status = 'Confirmed';
            doc.set('dispatchStatus', 'Sent', { strict: false });
            doc.set('emailedAt', new Date(), { strict: false });
            await doc.save();
        }
        else if (kind === 'purchase_order') {
            if (wasDraft)
                doc.status = 'Issued';
            doc.set('dispatchStatus', 'Sent', { strict: false });
            doc.set('emailedAt', new Date(), { strict: false });
            await doc.save();
        }
        else if (kind === 'credit_note') {
            if (wasDraft)
                doc.status = 'Open';
            doc.set('dispatchStatus', 'Sent', { strict: false });
            doc.set('emailedAt', new Date(), { strict: false });
            await doc.save();
        }
        else if (kind === 'delivery_challan') {
            if (wasDraft)
                doc.status = 'Open';
            doc.set('dispatchStatus', 'Sent', { strict: false });
            doc.set('emailedAt', new Date(), { strict: false });
            await doc.save();
        }
        else if (kind === 'payment_made') {
            doc.remittanceAdviceSent = true;
            doc.set('emailedAt', new Date(), { strict: false });
            await doc.save();
        }
        else if (kind === 'payment_received' || kind === 'recurring_invoice') {
            doc.set('emailedAt', new Date(), { strict: false });
            doc.set('emailMessageId', smtpResult.messageId, { strict: false });
            await doc.save();
        }
        NotificationService_1.NotificationService.notifyAdmins({
            orgId,
            type: 'email_sent',
            title: `${docTitle} #${docNumber} Emailed`,
            message: `${docTitle} #${docNumber} was sent to ${recipientEmail}.`,
            module: kind,
            entityId: String(doc._id),
            entityNumber: docNumber,
            link: moduleLink,
        }).catch(() => { });
        return res.status(200).json({
            success: true,
            message: `${docTitle} #${docNumber} emailed to ${recipientEmail}`,
            messageId: smtpResult.messageId,
            data: doc,
        });
    }
    catch (err) {
        console.error('[DocumentEmailController] Error:', err?.message || err);
        return res.status(500).json({ success: false, message: err?.message || 'Error dispatching email' });
    }
};
exports.dispatchDocumentByEmail = dispatchDocumentByEmail;
const createDocumentEmailHandler = (kind) => (req, res) => (0, exports.dispatchDocumentByEmail)(kind, req, res);
exports.createDocumentEmailHandler = createDocumentEmailHandler;
