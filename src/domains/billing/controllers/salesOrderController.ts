import { requestContext } from '../../../context';
import { Request, Response, NextFunction } from 'express';
import SalesOrder from '../models/SalesOrder';
import Invoice from '../models/Invoice';
import DeliveryChallan from '../../inventory/models/DeliveryChallan';
import { CustomerBalanceService } from '../services/CustomerBalanceService';
import { SalesOrderFulfillmentService } from '../services/SalesOrderFulfillmentService';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { PostingEngine } from '../../books/services/PostingEngine';
import Item from '../../inventory/models/Item';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { WebhookDispatcherService } from '../services/WebhookDispatcherService';
import mongoose from 'mongoose';
import { lockSalesOrderBilling, requiresShipmentBilling, shipmentBillingError } from '../services/ShipmentInvoiceService';
import { calculateSalesOrderAmounts } from '../services/SalesOrderAmounts';

export const createSalesOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    if (Array.isArray(req.body.items) && req.body.items.some((line: { taxRate?: unknown }) => line?.taxRate !== undefined)) {
      Object.assign(req.body, calculateSalesOrderAmounts(req.body));
    }

    let salesOrderNumber = req.body.salesOrderNumber;
    
    if (!salesOrderNumber) {
      let nextNum = (await SalesOrder.countDocuments(buildTenantFilter(orgId))) + 1;
      let isUnique = false;
      while (!isUnique) {
        salesOrderNumber = `SO-${String(nextNum).padStart(5, '0')}`;
        const exists = await SalesOrder.findOne({ salesOrderNumber, $or: [{ orgId }, { companyId: orgId }] });
        if (exists) {
          nextNum++;
        } else {
          isUnique = true;
        }
      }
    }
    
    // ERP Credit Limit Validation
    if (req.body.customer) {
        const total = req.body.total || 0;
        const creditCheck = await CustomerBalanceService.validateCreditLimit(req.body.customer, total);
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
    } else {
      const evalResult = await ApprovalWorkflowService.evaluateApprovalNeed(
        orgId,
        'sales_orders',
        Number(req.body.total || 0),
        user,
        userRole
      );

      if (evalResult.requiresApproval) {
        finalStatus = 'Draft';
        finalApprovalStatus = 'Pending';
      } else {
        finalStatus = 'Confirmed';
        finalApprovalStatus = 'Approved';
      }
    }

    const salesOrder = await SalesOrder.create({
      ...req.body,
      salesOrderNumber,
      status: finalStatus,
      approvalStatus: finalApprovalStatus,
      companyId: orgId,
      orgId,
      createdBy: userId
    });

    if (finalApprovalStatus === 'Pending') {
      await ApprovalWorkflowService.submitForApproval({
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
    } else if (finalStatus === 'Confirmed') {
      // Increment committed stock
      if (salesOrder.items && Array.isArray(salesOrder.items)) {
        for (const line of salesOrder.items) {
          if (line.item) {
            const qty = Number(line.quantity || 0);
            await Item.findByIdAndUpdate(line.item, {
              $inc: { committedStock: qty }
            });
          }
        }
      }
    }

    const populated = await SalesOrder.findById(salesOrder._id).populate('customer').populate('items.item');
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

export const getSalesOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const salesOrders = await SalesOrder.find(tenantFilter)
      .populate('customer')
      .populate('items.item')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: salesOrders });
  } catch (error) {
    next(error);
  }
};

export const getSalesOrderById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter = Object.keys(tenantFilter).length > 0 
      ? { _id: req.params.id, ...tenantFilter }
      : { _id: req.params.id };

    const salesOrder = await SalesOrder.findOne(filter)
      .populate('customer')
      .populate('items.item');
      
    if (!salesOrder) {
      return res.status(404).json({ success: false, message: 'Sales Order not found' });
    }
    res.status(200).json({ success: true, data: salesOrder });
  } catch (error) {
    next(error);
  }
};

export const updateSalesOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter = Object.keys(tenantFilter).length > 0 
      ? { _id: req.params.id, ...tenantFilter }
      : { _id: req.params.id };

    const orgId = (req as any).org?._id?.toString() || requestContext.getStore()?.orgId;
    if (!orgId) throw shipmentBillingError('An authenticated workspace is required.', 401);
    if (Object.keys(req.body).some(key => key.startsWith('$')) || ['orgId', 'companyId', '_id', 'shipmentBillingRevision', 'returnRevision'].some(key => Object.hasOwn(req.body, key))) {
      throw shipmentBillingError('Provide editable sales order fields.', 400);
    }
    const salesOrder = await mongoose.connection.transaction(async session => {
      const original = await lockSalesOrderBilling(orgId, String(req.params.id), session);
      if (!original) return null;
      if (await requiresShipmentBilling(orgId, String(original._id), session) ||
          await Invoice.exists({ ...buildTenantFilter(orgId), salesOrderId: original._id }).session(session)) {
        throw shipmentBillingError('This order has linked shipments or invoices. Keep its commercial terms in history.');
      }
      const values = { ...req.body };
      if (Array.isArray(values.items) && values.items.some((line: { taxRate?: unknown }) => line?.taxRate !== undefined)) {
        Object.assign(values, calculateSalesOrderAmounts({ ...original.toObject(), ...values }));
      }
      return SalesOrder.findOneAndUpdate(filter, { $set: values }, { session, returnDocument: 'after', runValidators: true });
    });
    if (salesOrder) await salesOrder.populate(['customer', 'items.item']);

    if (!salesOrder) {
      return res.status(404).json({ success: false, message: 'Sales Order not found' });
    }

    res.status(200).json({ success: true, data: salesOrder });
  } catch (error) {
    next(error);
  }
};

export const deleteSalesOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await ApprovalWorkflowService.resolveUserContext(req);
    if (!orgId) throw shipmentBillingError('An authenticated workspace is required.', 401);
    const orderId = String(req.params.id);
    const salesOrder = await mongoose.connection.transaction(async session => {
      const order = await lockSalesOrderBilling(orgId, orderId, session);
      if (!order) return null;
      const invoices = await Invoice.exists({ ...buildTenantFilter(orgId), salesOrderId: order._id }).session(session);
      if (invoices || await requiresShipmentBilling(orgId, orderId, session)) {
        throw shipmentBillingError('Keep this sales order in history because a shipment or invoice references it.');
      }
      return order.deleteOne({ session });
    });
    if (!salesOrder) {
      return res.status(404).json({ success: false, message: 'Sales Order not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    next(error);
  }
};

export const fulfillSalesOrder = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const { items } = req.body;
        const userId = (req as any).user?._id || 'system';

        const result = await SalesOrderFulfillmentService.fulfill(id as string, items, userId);
        res.status(200).json({ success: true, data: result });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
};

export const convertToDeliveryChallan = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userId } = await ApprovalWorkflowService.resolveUserContext(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const so = await SalesOrder.findOne(scopedIdFilter(String(req.params.id), orgId));
    if (!so) return res.status(404).json({ success: false, message: 'Sales Order not found' });

    let nextNum = (await DeliveryChallan.countDocuments({ $or: [{ orgId }, { companyId: orgId }] })) + 1;
    let challanNumber = `DC-${String(nextNum).padStart(5, '0')}`;
    while (await DeliveryChallan.findOne({ challanNumber, $or: [{ orgId }, { companyId: orgId }] })) {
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

    const dc = await DeliveryChallan.create({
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
    const soFilter = buildTenantFilter(orgId);
    for (const line of dcItems) {
      if (line.item) {
        const qty = Number(line.quantity || 0);
        await Item.findOneAndUpdate(
          { _id: line.item, ...soFilter },
          { $inc: { stock: -qty, currentStock: -qty, stockQuantity: -qty, stockOnHand: -qty, committedStock: -qty } }
        );
      }
    }

    // Post COGS GL entry
    await PostingEngine.handleEvent('DELIVERY_CHALLAN_ISSUED', {
      challanId: dc._id.toString(),
      companyId: orgId,
      total: dc.total || 0,
      challanDate: dc.challanDate
    });

    const populated = await DeliveryChallan.findById(dc._id).populate('customer').populate('items.item');
    res.status(201).json({ success: true, data: populated || dc });
  } catch (error) {
    next(error);
  }
};

export const convertToInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userId } = await ApprovalWorkflowService.resolveUserContext(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const { invoice, so } = await mongoose.connection.transaction(async session => {
      const so = await lockSalesOrderBilling(orgId, String(req.params.id), session);
      if (!so) throw shipmentBillingError('Sales Order not found', 404);
      if (await requiresShipmentBilling(orgId, String(so._id), session)) {
        throw shipmentBillingError('Issue this invoice from the linked shipment to use eligible quantities.');
      }
      if (await Invoice.exists({ ...buildTenantFilter(orgId), salesOrderId: so._id, status: { $ne: 'Void' } }).session(session)) {
        throw shipmentBillingError('An active invoice already references this order.');
      }

      let nextNum = (await Invoice.countDocuments({ $or: [{ orgId }, { companyId: orgId }] })) + 1;
      let invoiceNumber = `INV-${String(nextNum).padStart(5, '0')}`;
      while (await Invoice.findOne({ invoiceNumber, $or: [{ orgId }, { companyId: orgId }] })) {
        nextNum++;
        invoiceNumber = `INV-${String(nextNum).padStart(5, '0')}`;
      }

      const invItems = (so.items || []).map(item => ({
        item: item.item,
        description: item.description,
        quantity: item.quantity,
        rate: item.rate,
        amount: item.amount,
        taxRate: item.taxRate, taxAmount: item.taxAmount, discountAmount: item.discountAmount
      }));

      const invoice = await new Invoice({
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
        crmClientId: (so as any).crmClientId,
        crmDealId: (so as any).crmDealId,
        source: (so as any).crmDealId ? 'crm' : ((so as any).source || 'direct'),
        createdBy: userId
      }).save({ session });

      so.status = 'Invoiced';
      await so.save({ session });
      return { invoice, so };
    });

    WebhookDispatcherService.dispatchBillingEvent(orgId, 'invoice.created', {
      crmClientId: (invoice as any).crmClientId || (so as any).crmClientId,
      crmDealId: (invoice as any).crmDealId || (so as any).crmDealId,
      customerId: invoice.customer?.toString(),
      invoiceNumber: invoice.invoiceNumber,
      number: invoice.invoiceNumber,
      total: invoice.total,
      currency: (invoice as any).currency || 'INR',
      status: invoice.status
    }, { domain: 'billing', entityId: invoice._id.toString() }).catch(() => {});

    // GL Posting
    await PostingEngine.handleEvent('INVOICE_APPROVED', {
      invoiceId: invoice._id.toString(),
      companyId: orgId,
      customerId: invoice.customer?.toString(),
      subTotal: invoice.subTotal || 0,
      taxTotal: invoice.taxTotal || 0,
      grandTotal: invoice.total || 0,
      invoiceDate: invoice.invoiceDate,
      invoiceNumber: invoice.invoiceNumber
    });

    const populated = await Invoice.findById(invoice._id).populate('customer').populate('items.item');
    res.status(201).json({ success: true, data: populated || invoice });
  } catch (error) {
    next(error);
  }
};
