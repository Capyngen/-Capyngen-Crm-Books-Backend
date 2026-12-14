import AuditLog from '../../books/models/AuditLog';
import { getPagination, paginationMeta } from '../../../core/http/apiResponse';
import { customerDocumentBalances } from '../services/CustomerBalances';
import { getCustomerReceivableStatement } from '../services/CustomerStatementService';
import { customerAccess } from '../services/CustomerWorkspaceAccess';
import { requestContext } from '../../../context';
import { LedgerService } from '../../books/services/ledgerService';
import { PostingEngine } from '../../books/services/PostingEngine';
import { Request, Response, NextFunction } from 'express';
import Customer from '../models/Customer';
import Invoice from '../models/Invoice';
import Quote from '../models/Quote';
import SalesOrder from '../models/SalesOrder';
import PaymentReceived from '../models/PaymentReceived';
import CreditNote from '../models/CreditNote';
import mongoose from 'mongoose';
import RecurringInvoice from '../models/RecurringInvoice';

export const createCustomer = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await customerAccess(req, 'create');
    const name = String(req.body.name || req.body.displayName || req.body.companyName || '').trim();
    if (!name) return res.status(400).json({ success: false, message: 'Customer name is required' });
    if (Number(req.body.openingBalance || 0) !== 0) return res.status(409).json({ success: false, message: 'Use opening balance reconciliation to record an opening position' });
    const fields = ['displayName', 'customerType', 'firstName', 'lastName', 'companyName', 'email', 'phone', 'website',
      'currency', 'paymentTerms', 'billingAddress', 'shippingAddress', 'contactPersons', 'remarks', 'status', 'creditLimit',
      'taxId', 'gstin', 'legalName', 'industry', 'primaryContact', 'billingInfo', 'tags', 'salutation', 'mobile', 'pan', 'customFields'];
    const payload = Object.fromEntries(fields.filter(field => Object.hasOwn(req.body, field)).map(field => [field, req.body[field]]));
    if (payload.creditLimit !== undefined && (typeof payload.creditLimit !== 'number' || !Number.isFinite(payload.creditLimit) || payload.creditLimit < 0))
      return res.status(400).json({ success: false, message: 'Credit limit must be a nonnegative number' });
    const product = /\/api\/v1\/(books|billing|inventory)\b/.exec(req.baseUrl)?.[1] || 'books';
    const customer = await Customer.create({ ...payload, name, companyId: orgId, orgId, createdBy: actor.id, source: product });

    res.status(201).json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

export const getCustomers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { capabilities } = await customerAccess(req, 'view');
    const tenantFilter = buildTenantFilter(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [customers, total] = await Promise.all([
      Customer.find(tenantFilter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      Customer.countDocuments(tenantFilter)
    ]);
    const ids = customers.map(customer => customer._id);
    const [invoices, payments, credits] = capabilities.statement ? await Promise.all([
      Invoice.find({ ...tenantFilter, customer: { $in: ids }, status: { $nin: ['Draft', 'Void', 'Paid'] } }).select('customer currency balanceDue').lean(),
      PaymentReceived.find({ ...tenantFilter, customer: { $in: ids }, status: { $ne: 'Void' } }).select('customer currency unusedAmount').lean(),
      CreditNote.find({ ...tenantFilter, customer: { $in: ids }, status: { $nin: ['Draft', 'Void', 'Closed'] } }).select('customer currency remainingCredits').lean()
    ]) : [[], [], []];
    const balances = customerDocumentBalances(invoices as any[], [
      ...credits, ...payments.map(payment => ({ customer: payment.customer, currency: payment.currency, remainingCredits: payment.unusedAmount }))
    ] as any[]);
    const enriched = customers.map((customer: any) => ({ ...customer, capabilities,
      ...(capabilities.statement ? balances(String(customer._id), customer.currency) : {
        receivables: null, outstandingReceivable: null, unusedCredits: null, availableCredit: null, openingBalance: null,
        balancesByCurrency: [], financialSummaryRestricted: true
      })
    }));

    res.status(200).json({ success: true, data: enriched, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};

export const findCustomerById = async (customerId: string, extraFilter: any = buildTenantFilter()) => {
  let customer: any = mongoose.isValidObjectId(customerId) ? await Customer.findOne({ _id: customerId, ...extraFilter }).lean() : null;
  if (!customer && mongoose.isValidObjectId(customerId)) {
    const objId = new mongoose.Types.ObjectId(customerId);
    customer = (await mongoose.connection.collection('customers').findOne({ _id: objId, ...extraFilter })) ||
               (await mongoose.connection.collection('clientaccounts').findOne({ _id: objId, ...extraFilter }));
  } else if (!customer) {
    customer = (await mongoose.connection.collection('customers').findOne({ _id: customerId as any, ...extraFilter })) ||
               (await mongoose.connection.collection('clientaccounts').findOne({ _id: customerId as any, ...extraFilter }));
  }
  return customer;
};

export const getCustomerById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const customer = await findCustomerById(String(req.params.id || ''), tenantFilter);

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const { capabilities } = await customerAccess(req, 'view');
    const [invoices, payments, credits] = capabilities.statement ? await Promise.all([
      Invoice.find({ ...tenantFilter, customer: customer._id, status: { $nin: ['Draft', 'Void', 'Paid'] } }).select('customer currency balanceDue').lean(),
      PaymentReceived.find({ ...tenantFilter, customer: customer._id, status: { $ne: 'Void' } }).select('customer currency unusedAmount').lean(),
      CreditNote.find({ ...tenantFilter, customer: customer._id, status: { $nin: ['Draft', 'Void', 'Closed'] } }).select('customer currency remainingCredits').lean()
    ]) : [[], [], []];
    const balances = customerDocumentBalances(invoices as any[], [
      ...credits, ...payments.map(payment => ({ customer: payment.customer, currency: payment.currency, remainingCredits: payment.unusedAmount }))
    ] as any[]);
    const enriched = { ...customer, id: String(customer._id), capabilities,
      ...(capabilities.statement ? balances(String(customer._id), customer.currency) : {
        receivables: null, outstandingReceivable: null, unusedCredits: null, availableCredit: null, openingBalance: null,
        balancesByCurrency: [], financialSummaryRestricted: true
      })
    };

    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

export const updateCustomer = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter = Object.keys(tenantFilter).length > 0 
      ? { _id: req.params.id, ...tenantFilter }
      : { _id: req.params.id };

    const immutable = ['_id', 'orgId', 'companyId', 'tenantId', 'crmClientId', 'createdBy', 'currency'];
    const current = await Customer.findOne(filter);
    if (!current) return res.status(404).json({ success: false, message: 'Customer not found' });
    for (const field of immutable) {
      if (req.body[field] !== undefined && JSON.stringify(req.body[field]) !== JSON.stringify(current.get(field))) {
        return res.status(409).json({ success: false, message: 'Use the dedicated workflow to change customer identity or accounting balances' });
      }
    }
    if (Number(req.body.openingBalance || 0) !== 0) return res.status(409).json({ success: false, message: 'Use opening balance reconciliation to change an opening position' });
    const editable = ['name', 'displayName', 'customerType', 'firstName', 'lastName', 'companyName', 'email', 'phone', 'website',
      'paymentTerms', 'billingAddress', 'shippingAddress', 'contactPersons', 'remarks', 'status', 'creditLimit', 'taxId', 'gstin',
      'legalName', 'industry', 'primaryContact', 'billingInfo', 'tags', 'salutation', 'mobile', 'pan', 'customFields'];
    const updates = Object.fromEntries(editable.filter(field => Object.hasOwn(req.body, field)).map(field => [field, req.body[field]]));
    if (updates.creditLimit !== undefined && (typeof updates.creditLimit !== 'number' || !Number.isFinite(updates.creditLimit) || updates.creditLimit < 0))
      return res.status(400).json({ success: false, message: 'Credit limit must be a nonnegative number' });
    if (!updates.name && updates.displayName) updates.name = updates.displayName; const customer = await Customer.findOneAndUpdate(filter, { $set: updates }, { returnDocument: 'after', runValidators: true });

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }
    res.status(200).json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

export const deleteCustomer = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, actor } = await customerAccess(req, 'delete');
    const filter = { _id: req.params.id, ...buildTenantFilter(req) };
    await mongoose.connection.transaction(async session => {
      const customer = await Customer.findOne(filter).session(session);
      if (!customer) throw Object.assign(new Error('Customer not found'), { statusCode: 404 });
      if (customer.source === 'crm' || customer.crmClientId)
        throw Object.assign(new Error('This shared CRM customer is managed by its source application. ERP cannot delete its master record'), { statusCode: 409 });
      const relation = { $and: [buildTenantFilter(orgId), { $or: [{ customer: customer._id }, { customerId: String(customer._id) }] }] };
      const linked = await Promise.all([Invoice, Quote, SalesOrder, PaymentReceived, CreditNote, RecurringInvoice].map(model =>
        (model as mongoose.Model<any>).exists(relation).session(session)));
      if (linked.some(Boolean)) throw Object.assign(new Error('Customers with transaction history cannot be deleted. Set the customer inactive to retain its documents'), { statusCode: 409 });
      await AuditLog.create([{ orgId, userId: actor.id, module: 'Customer', action: 'Delete', recordId: customer._id,
        oldValues: customer.toObject(), reason: 'Delete unreferenced ERP customer' }], { session });
      await Customer.deleteOne(filter, { session });
    });
    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    next(error);
  }
};

export const getCustomerTransactions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await customerAccess(req, 'view');
    const orgId = (req as any).org?._id || requestContext.getStore()?.orgId;
    const customerId = String(req.params.id || "");

    if (!await findCustomerById(customerId, buildTenantFilter(req))) return res.status(404).json({ success: false, message: 'Customer not found' });
    const customerFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { customer: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customer: new mongoose.Types.ObjectId(customerId) }] : []),
        { 'customer._id': customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose.Types.ObjectId(customerId) }] : []),
        { customerId: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customerId: new mongoose.Types.ObjectId(customerId) }] : [])
      ]
    }] };

    const [invoices, quotes, salesOrders, paymentsReceived, creditNotes, subscriptions] = await Promise.all([
      related.invoices ? Invoice.find(customerFilter).sort({ invoiceDate: -1, createdAt: -1 }).lean() : Promise.resolve([]),
      related.quotes ? Quote.find(customerFilter).sort({ quoteDate: -1, createdAt: -1 }).lean() : Promise.resolve([]),
      related.salesOrders ? SalesOrder.find(customerFilter).sort({ salesOrderDate: -1, createdAt: -1 }).lean() : Promise.resolve([]),
      related.paymentsReceived ? PaymentReceived.find(customerFilter).sort({ paymentDate: -1, createdAt: -1 }).lean() : Promise.resolve([]),
      related.creditNotes ? CreditNote.find(customerFilter).sort({ creditNoteDate: -1, createdAt: -1 }).lean() : Promise.resolve([]),
      related.subscriptions ? RecurringInvoice.find(customerFilter).sort({ createdAt: -1 }).lean() : Promise.resolve([])
    ]);

    res.status(200).json({
      success: true,
      data: {
        invoices,
        quotes,
        salesOrders,
        paymentsReceived, payments: paymentsReceived,
        creditNotes,
        subscriptions, restrictedSections: Object.entries(related).filter(([, allowed]) => !allowed).map(([key]) => key)
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getCustomerStatement = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await customerAccess(req, 'statement');
    const statement = await getCustomerReceivableStatement(orgId, String(req.params.id || ''), req.query);
    res.status(200).json({ success: true, data: statement });
  } catch (error) { next(error); }
};

export const getCustomerActivity = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await customerAccess(req, 'view');
    const customerId = String(req.params.id || "");
    const customer = await findCustomerById(customerId, buildTenantFilter(req));
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const customerFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { customer: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customer: new mongoose.Types.ObjectId(customerId) }] : []),
        { 'customer._id': customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose.Types.ObjectId(customerId) }] : []),
        { customerId: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customerId: new mongoose.Types.ObjectId(customerId) }] : [])
      ]
    }] };

    const [invoices, quotes, salesOrders, payments, creditNotes] = await Promise.all([
      related.invoices ? Invoice.find(customerFilter).sort({ createdAt: -1, invoiceDate: -1 }).limit(20).lean() : Promise.resolve([]),
      related.quotes ? Quote.find(customerFilter).sort({ createdAt: -1, quoteDate: -1 }).limit(10).lean() : Promise.resolve([]),
      related.salesOrders ? SalesOrder.find(customerFilter).sort({ createdAt: -1, salesOrderDate: -1 }).limit(10).lean() : Promise.resolve([]),
      related.paymentsReceived ? PaymentReceived.find(customerFilter).sort({ createdAt: -1, paymentDate: -1 }).limit(20).lean() : Promise.resolve([]),
      related.creditNotes ? CreditNote.find(customerFilter).sort({ createdAt: -1, creditNoteDate: -1 }).limit(10).lean() : Promise.resolve([])
    ]);

    const activityList: any[] = [];

    // 1. Initial Creation Event
    activityList.push({
      id: `act-create-${customer._id}`,
      action: 'Created',
      type: 'create',
      title: 'Customer Profile Created',
      description: `Customer "${customer.displayName || customer.name}" was registered in the ERP.`,
      actorName: (customer as any).createdByName || 'System / Staff',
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
        timestamp: (inv as any).createdAt || inv.invoiceDate,
        date: inv.invoiceDate || (inv as any).createdAt,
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
        timestamp: (pmt as any).createdAt || pmt.paymentDate,
        date: pmt.paymentDate || (pmt as any).createdAt,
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
        timestamp: (so as any).createdAt || so.salesOrderDate,
        date: so.salesOrderDate || (so as any).createdAt,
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
        timestamp: (qt as any).createdAt || qt.quoteDate,
        date: qt.quoteDate || (qt as any).createdAt,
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
        timestamp: (cn as any).createdAt || cn.creditNoteDate,
        date: cn.creditNoteDate || (cn as any).createdAt,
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
  } catch (error) {
    next(error);
  }
};

export const getCustomerSubscriptions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await customerAccess(req, 'view');
    if (!related.subscriptions) return res.status(403).json({ success: false, message: 'Related customer document permission is required' });
    const customerId = String(req.params.id || "");
    if (!await findCustomerById(customerId, buildTenantFilter(req))) return res.status(404).json({ success: false, message: 'Customer not found' });
    const customerFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { customer: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customer: new mongoose.Types.ObjectId(customerId) }] : []),
        { 'customer._id': customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose.Types.ObjectId(customerId) }] : []),
        { customerId: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customerId: new mongoose.Types.ObjectId(customerId) }] : [])
      ]
    }] };

    const subs = await RecurringInvoice.find(customerFilter).sort({ createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: subs.length, data: subs });
  } catch (error) { next(error); }
};

export const getCustomerInvoices = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await customerAccess(req, 'view');
    if (!related.invoices) return res.status(403).json({ success: false, message: 'Related customer document permission is required' });
    const customerId = String(req.params.id || "");
    if (!await findCustomerById(customerId, buildTenantFilter(req))) return res.status(404).json({ success: false, message: 'Customer not found' });
    const customerFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { customer: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customer: new mongoose.Types.ObjectId(customerId) }] : []),
        { 'customer._id': customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose.Types.ObjectId(customerId) }] : []),
        { customerId: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customerId: new mongoose.Types.ObjectId(customerId) }] : [])
      ]
    }] };
    const invoices = await Invoice.find(customerFilter).sort({ invoiceDate: -1, createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: invoices.length, data: invoices });
  } catch (error) { next(error); }
};

export const getCustomerQuotes = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await customerAccess(req, 'view');
    if (!related.quotes) return res.status(403).json({ success: false, message: 'Related customer document permission is required' });
    const customerId = String(req.params.id || "");
    if (!await findCustomerById(customerId, buildTenantFilter(req))) return res.status(404).json({ success: false, message: 'Customer not found' });
    const customerFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { customer: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customer: new mongoose.Types.ObjectId(customerId) }] : []),
        { 'customer._id': customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose.Types.ObjectId(customerId) }] : []),
        { customerId: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customerId: new mongoose.Types.ObjectId(customerId) }] : [])
      ]
    }] };
    const quotes = await Quote.find(customerFilter).sort({ quoteDate: -1, createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: quotes.length, data: quotes });
  } catch (error) { next(error); }
};

export const getCustomerSalesOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await customerAccess(req, 'view');
    if (!related.salesOrders) return res.status(403).json({ success: false, message: 'Related customer document permission is required' });
    const customerId = String(req.params.id || "");
    if (!await findCustomerById(customerId, buildTenantFilter(req))) return res.status(404).json({ success: false, message: 'Customer not found' });
    const customerFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { customer: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customer: new mongoose.Types.ObjectId(customerId) }] : []),
        { 'customer._id': customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose.Types.ObjectId(customerId) }] : []),
        { customerId: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customerId: new mongoose.Types.ObjectId(customerId) }] : [])
      ]
    }] };
    const orders = await SalesOrder.find(customerFilter).sort({ salesOrderDate: -1, createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: orders.length, data: orders });
  } catch (error) { next(error); }
};

export const getCustomerPayments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await customerAccess(req, 'view');
    if (!related.paymentsReceived) return res.status(403).json({ success: false, message: 'Related customer document permission is required' });
    const customerId = String(req.params.id || "");
    if (!await findCustomerById(customerId, buildTenantFilter(req))) return res.status(404).json({ success: false, message: 'Customer not found' });
    const customerFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { customer: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customer: new mongoose.Types.ObjectId(customerId) }] : []),
        { 'customer._id': customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose.Types.ObjectId(customerId) }] : []),
        { customerId: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customerId: new mongoose.Types.ObjectId(customerId) }] : [])
      ]
    }] };
    const payments = await PaymentReceived.find(customerFilter).sort({ paymentDate: -1, createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: payments.length, data: payments });
  } catch (error) { next(error); }
};

export const getCustomerCreditNotes = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { related } = await customerAccess(req, 'view');
    if (!related.creditNotes) return res.status(403).json({ success: false, message: 'Related customer document permission is required' });
    const customerId = String(req.params.id || "");
    if (!await findCustomerById(customerId, buildTenantFilter(req))) return res.status(404).json({ success: false, message: 'Customer not found' });
    const customerFilter = { $and: [buildTenantFilter(req), {
      $or: [
        { customer: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customer: new mongoose.Types.ObjectId(customerId) }] : []),
        { 'customer._id': customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ 'customer._id': new mongoose.Types.ObjectId(customerId) }] : []),
        { customerId: customerId },
        ...(mongoose.isValidObjectId(customerId) ? [{ customerId: new mongoose.Types.ObjectId(customerId) }] : [])
      ]
    }] };
    const notes = await CreditNote.find(customerFilter).sort({ creditNoteDate: -1, createdAt: -1 }).lean();
    res.status(200).json({ success: true, count: notes.length, data: notes });
  } catch (error) { next(error); }
};

export const getCustomerPortalLink = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const customer = await findCustomerById(String(req.params.id || ''), tenantFilter);
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });

    const { CustomerPortalService } = await import('../services/CustomerPortalService');
    const host = (req.headers.origin as string) || (req.get('host') ? `${req.protocol}://${req.get('host')}` : process.env.FRONTEND_URL || '');
    const link = await CustomerPortalService.generateSecurePortalLink(customer._id.toString(), tenantFilter, host);
    res.status(200).json({ success: true, link, url: link });
  } catch (error) { next(error); }
};
