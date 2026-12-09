"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomerPortalService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const Invoice_1 = __importDefault(require("../models/Invoice"));
const PaymentReceived_1 = __importDefault(require("../models/PaymentReceived"));
const Customer_1 = __importDefault(require("../models/Customer"));
const hrmsAuth_1 = require("../../../core/middlewares/hrmsAuth");
const tenantFilter_1 = require("../../../core/utils/tenantFilter");
class CustomerPortalService {
    /**
     * Generate a cryptographically signed customer portal URL scoped to customerId + orgId.
     */
    static async generateSecurePortalLink(customerId, tenantFilter = {}, baseOrigin) {
        const query = Object.keys(tenantFilter).length > 0 ? { _id: customerId, ...tenantFilter } : { _id: customerId };
        let customer = await Customer_1.default.findOne(query).lean().catch(() => null);
        if (!customer && mongoose_1.default.isValidObjectId(customerId)) {
            const objId = new mongoose_1.default.Types.ObjectId(customerId);
            const colQuery = Object.keys(tenantFilter).length > 0 ? { _id: objId, ...tenantFilter } : { _id: objId };
            customer =
                (await mongoose_1.default.connection.collection('customers').findOne(colQuery)) ||
                    (await mongoose_1.default.connection.collection('clientaccounts').findOne(colQuery));
        }
        if (!customer)
            throw new Error('Customer not found');
        const orgId = (customer.orgId || customer.companyId || '').toString();
        const portalToken = jsonwebtoken_1.default.sign({
            scope: 'customer_portal',
            customerId: customer._id.toString(),
            orgId,
        }, (0, hrmsAuth_1.getJwtSecret)(), { expiresIn: '7d' });
        const origin = (baseOrigin || process.env.FRONTEND_URL || '').replace(/\/+$/, '');
        return `${origin}/portal/pay?token=${portalToken}`;
    }
    /**
     * Get Statement of Account (SOA) for a specific customer strictly scoped by orgId.
     */
    static async getStatementOfAccount(customerId, startDate, endDate, orgId) {
        const tenantScope = orgId ? (0, tenantFilter_1.buildTenantFilter)(orgId) : {};
        const dateFilter = !isNaN(startDate.getTime()) && !isNaN(endDate.getTime())
            ? { $gte: startDate, $lte: endDate }
            : undefined;
        const invoices = await Invoice_1.default.find({
            customer: customerId,
            ...(dateFilter ? { invoiceDate: dateFilter } : {}),
            status: { $ne: 'Draft' },
            ...tenantScope,
        })
            .sort({ invoiceDate: 1 })
            .select('invoiceNumber invoiceDate total balanceDue status invoiceType');
        const payments = await PaymentReceived_1.default.find({
            customer: customerId,
            ...(dateFilter ? { paymentDate: dateFilter } : {}),
            ...tenantScope,
        })
            .sort({ paymentDate: 1 })
            .select('paymentNumber paymentDate amount unusedAmount paymentMode');
        const ledger = [];
        invoices.forEach((inv) => {
            ledger.push({
                date: inv.invoiceDate,
                type: 'Invoice',
                reference: inv.invoiceNumber,
                debit: inv.total,
                credit: 0,
                balance: 0,
                status: inv.status,
            });
        });
        payments.forEach((pay) => {
            ledger.push({
                date: pay.paymentDate,
                type: 'Payment',
                reference: pay.paymentNumber,
                debit: 0,
                credit: pay.amount,
                balance: 0,
                status: 'Closed',
            });
        });
        ledger.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        let finalRunningBalance = 0;
        ledger.forEach((entry) => {
            finalRunningBalance += entry.debit;
            finalRunningBalance -= entry.credit;
            entry.balance = finalRunningBalance;
        });
        return {
            openingBalance: 0,
            closingBalance: finalRunningBalance,
            ledger,
        };
    }
    /**
     * Get open invoices for the customer portal strictly scoped by orgId.
     */
    static async getOpenInvoices(customerId, orgId) {
        const tenantScope = orgId ? (0, tenantFilter_1.buildTenantFilter)(orgId) : {};
        return await Invoice_1.default.find({
            customer: customerId,
            status: { $in: ['Open', 'Sent', 'Viewed', 'PartiallyPaid', 'Overdue'] },
            balanceDue: { $gt: 0 },
            ...tenantScope,
        })
            .select('invoiceNumber invoiceDate dueDate total balanceDue status notes')
            .sort({ invoiceDate: 1 });
    }
}
exports.CustomerPortalService = CustomerPortalService;
