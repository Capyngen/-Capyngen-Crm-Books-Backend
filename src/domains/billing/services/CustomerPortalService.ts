import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import Invoice from '../models/Invoice';
import PaymentReceived from '../models/PaymentReceived';
import Customer from '../models/Customer';
import { getJwtSecret } from '../../../core/middlewares/hrmsAuth';
import { buildTenantFilter } from '../../../core/utils/tenantFilter';

export class CustomerPortalService {
  /**
   * Generate a cryptographically signed customer portal URL scoped to customerId + orgId.
   */
  static async generateSecurePortalLink(
    customerId: string | mongoose.Types.ObjectId,
    tenantFilter: Record<string, any> = {},
    baseOrigin?: string
  ): Promise<string> {
    const query = Object.keys(tenantFilter).length > 0 ? { _id: customerId, ...tenantFilter } : { _id: customerId };
    let customer: any = await Customer.findOne(query).lean().catch(() => null);
    if (!customer && mongoose.isValidObjectId(customerId)) {
      const objId = new mongoose.Types.ObjectId(customerId);
      const colQuery = Object.keys(tenantFilter).length > 0 ? { _id: objId, ...tenantFilter } : { _id: objId };
      customer =
        (await mongoose.connection.collection('customers').findOne(colQuery)) ||
        (await mongoose.connection.collection('clientaccounts').findOne(colQuery));
    }
    if (!customer) throw new Error('Customer not found');

    const orgId = (customer.orgId || customer.companyId || '').toString();
    const portalToken = jwt.sign(
      {
        scope: 'customer_portal',
        customerId: customer._id.toString(),
        orgId,
      },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    const origin = (baseOrigin || process.env.FRONTEND_URL || '').replace(/\/+$/, '');
    return `${origin}/portal/pay?token=${portalToken}`;
  }

  /**
   * Get Statement of Account (SOA) for a specific customer strictly scoped by orgId.
   */
  static async getStatementOfAccount(
    customerId: string | mongoose.Types.ObjectId,
    startDate: Date,
    endDate: Date,
    orgId?: string
  ) {
    const tenantScope = orgId ? buildTenantFilter(orgId) : {};
    const dateFilter =
      !isNaN(startDate.getTime()) && !isNaN(endDate.getTime())
        ? { $gte: startDate, $lte: endDate }
        : undefined;

    const invoices = await Invoice.find({
      customer: customerId,
      ...(dateFilter ? { invoiceDate: dateFilter } : {}),
      status: { $ne: 'Draft' },
      ...tenantScope,
    })
      .sort({ invoiceDate: 1 })
      .select('invoiceNumber invoiceDate total balanceDue status invoiceType');

    const payments = await PaymentReceived.find({
      customer: customerId,
      ...(dateFilter ? { paymentDate: dateFilter } : {}),
      ...tenantScope,
    })
      .sort({ paymentDate: 1 })
      .select('paymentNumber paymentDate amount unusedAmount paymentMode');

    const ledger: any[] = [];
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
  static async getOpenInvoices(customerId: string | mongoose.Types.ObjectId, orgId?: string) {
    const tenantScope = orgId ? buildTenantFilter(orgId) : {};
    return await Invoice.find({
      customer: customerId,
      status: { $in: ['Open', 'Sent', 'Viewed', 'PartiallyPaid', 'Overdue'] },
      balanceDue: { $gt: 0 },
      ...tenantScope,
    })
      .select('invoiceNumber invoiceDate dueDate total balanceDue status notes')
      .sort({ invoiceDate: 1 });
  }
}
