import { requestContext } from '../../../context';
import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import PurchaseOrder from '../models/PurchaseOrder';
import Bill from '../models/Bill';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { buildTenantFilter } from '../../../core/utils/tenantFilter';

export const createPurchaseOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);

    const requestedStatus = req.body.status || 'Issued';
    let finalStatus = requestedStatus;
    let finalApprovalStatus = 'Approved';

    if (requestedStatus === 'Draft') {
      finalStatus = 'Draft';
      finalApprovalStatus = 'Draft';
    } else {
      const evalResult = await ApprovalWorkflowService.evaluateApprovalNeed(
        orgId,
        'purchase_orders',
        Number(req.body.total || 0),
        user,
        userRole
      );

      if (evalResult.requiresApproval) {
        finalStatus = 'Draft';
        finalApprovalStatus = 'Pending';
      } else {
        finalStatus = 'Issued';
        finalApprovalStatus = 'Approved';
      }
    }

    const subTotal = Number(req.body.subTotal ?? req.body.subtotal ?? req.body.totalAmount ?? req.body.total ?? 0);
    const totalAmount = Number(req.body.totalAmount ?? req.body.total ?? subTotal);
    const poNumber = req.body.poNumber || req.body.purchaseOrderNumber || req.body.orderNumber || `PO-${Date.now()}`;
    const vendorId = req.body.vendorId || req.body.vendor;
    const lineItems = req.body.lineItems || (req.body.items || []).map((it: any) => ({
      itemId: it.item || it.itemId,
      account: it.account || 'Inventory Asset',
      quantity: Number(it.quantity || 1),
      rate: Number(it.rate || 0),
      amount: Number(it.amount || ((it.quantity || 1) * (it.rate || 0)))
    }));

    const doc = await PurchaseOrder.create({
      ...req.body,
      vendorId,
      poNumber,
      orderDate: req.body.orderDate ? new Date(req.body.orderDate) : new Date(),
      subTotal,
      totalAmount,
      currency: req.body.currency || 'INR',
      lineItems,
      status: finalStatus,
      approvalStatus: finalApprovalStatus,
      companyId: orgId,
      orgId,
      createdBy: userId
    });

    if (finalApprovalStatus === 'Pending') {
      await ApprovalWorkflowService.submitForApproval({
        orgId,
        module: 'purchase_orders',
        documentId: doc._id.toString(),
        documentNumber: doc.purchaseOrderNumber,
        amount: Number(req.body.total || 0),
        customerOrVendorName: req.body.vendorName || 'Vendor',
        requestedBy: userId || 'system',
        requestedByName: user?.displayName || user?.name || user?.email,
        creatorRoleId: roleId
      });
    }

    res.status(201).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const getPurchaseOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const docs = await PurchaseOrder.find(tenantFilter)
      .populate('vendorId', 'displayName companyName vendorName')
      .populate('customerId', 'displayName')
      .sort({ createdAt: -1 });

    const enriched = docs.map((po: any) => {
      const obj = po.toObject ? po.toObject() : po;
      obj.totalAmount = obj.totalAmount || obj.total || 0;
      obj.poDate = obj.poDate || obj.date || obj.createdAt;
      const v = obj.vendorId || obj.vendor;
      if (v && typeof v === 'object') {
        obj.vendorName = v.displayName || v.vendorName || v.companyName || obj.vendorName;
      }
      return obj;
    });

    res.status(200).json({ success: true, count: enriched.length, data: enriched });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const getPurchaseOrderById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const doc = await PurchaseOrder.findOne(filter)
      .populate('vendorId', 'displayName')
      .populate('customerId', 'displayName');
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Purchase Order not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updatePurchaseOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const doc = await PurchaseOrder.findOneAndUpdate(filter, req.body, {
      new: true,
      runValidators: true
    });
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Purchase Order not found' });
    }
    res.status(200).json({ success: true, data: doc });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deletePurchaseOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const filter: any = { _id: req.params.id, ...tenantFilter };
    const doc = await PurchaseOrder.findOneAndDelete(filter);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Purchase Order not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

import { PurchaseOrderApprovalService } from '../services/PurchaseOrderApprovalService';

export const requestPOApproval = async (req: Request, res: Response) => {
    try {
        const po = await PurchaseOrderApprovalService.requestApproval(req.params.id, 'system-user');
        res.status(200).json({ success: true, data: po });
    } catch (e: any) { res.status(400).json({ success: false, message: e.message }); }
};

export const approvePOManager = async (req: Request, res: Response) => {
    try {
        const po = await PurchaseOrderApprovalService.approveByManager(req.params.id, 'manager-user');
        res.status(200).json({ success: true, data: po });
    } catch (e: any) { res.status(400).json({ success: false, message: e.message }); }
};

export const convertToBill = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po) {
      return res.status(404).json({ success: false, message: 'Purchase Order not found' });
    }

    const orgId = po.companyId || po.orgId || (req as any).org?._id?.toString() || requestContext.getStore()?.orgId;

    const count = await Bill.countDocuments({ $or: [{ companyId: orgId }, { orgId }] });
    const billNumber = `BILL-${String(count + 1).padStart(5, '0')}`;

    const newBill = await Bill.create({
      orgId,
      companyId: orgId,
      vendorId: po.vendorId,
      billNumber,
      orderNumber: po.poNumber,
      purchaseOrderId: po._id,
      billDate: new Date(),
      dueDate: po.deliveryDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      accountsPayable: 'Accounts Payable',
      lineItems: po.lineItems.map((item: any) => ({
        itemId: item.itemId,
        account: item.account || 'Cost of Goods Sold',
        quantity: item.quantity,
        rate: item.rate,
        discount: 0,
        amount: item.amount
      })),
      subTotal: po.subTotal,
      discount: po.discount || 0,
      discountType: po.discountType || 'amount',
      taxWithheldType: po.taxWithheldType || 'none',
      taxWithheldAmount: po.taxWithheldAmount || 0,
      adjustment: po.adjustment || 0,
      totalAmount: po.totalAmount,
      balanceDue: po.totalAmount,
      status: 'Open',
      approvalStatus: 'Approved',
      createdBy: (req as any).user?._id || 'system'
    });

    po.status = 'Billed';
    await po.save();

    // Post Bill to General Ledger & Journal consistently
    try {
      const { PostingEngine } = await import('../../books/services/PostingEngine');
      await PostingEngine.handleEvent('BILL_APPROVED', {
        billId: newBill._id.toString(),
        companyId: String(orgId),
        vendorId: newBill.vendorId?.toString(),
        subTotal: newBill.subTotal || 0,
        taxTotal: newBill.taxTotal || 0,
        grandTotal: newBill.totalAmount || 0,
        billDate: newBill.billDate,
        billNumber: newBill.billNumber
      });
    } catch (glErr) {
      console.error('Failed to post converted PO Bill to GL:', glErr);
    }
    try {
      await import('../../../core/events/eventBus').then(m => m.eventBus.emitAsync(m.EVENTS.BILL_CREATED, { bill: newBill, companyId: String(orgId) }));
    } catch (evErr) {
      console.warn('PO Bill eventBus error:', evErr);
    }

    res.status(201).json({
      success: true,
      message: 'Purchase Order successfully converted to Bill',
      data: newBill
    });
  } catch (error) {
    next(error);
  }
};

export const convertToReceive = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po) {
      return res.status(404).json({ success: false, message: 'Purchase Order not found' });
    }

    // Increment physical warehouse stock for line items
    const Item = mongoose.models.BooksItem || mongoose.models.Item;
    if (Item) {
      for (const line of po.lineItems) {
        if (line.itemId) {
          const qty = Number(line.quantity || 0);
          await Item.findByIdAndUpdate(line.itemId, {
            $inc: { stockOnHand: qty, stock: qty, currentStock: qty, stockQuantity: qty }
          });
        }
      }
    }

    po.status = 'Received';
    await po.save();

    // Create Goods Receipt Note (GRN) / PurchaseReceive record in DB
    const db = mongoose.connection.db;
    let grnDoc: any = null;
    if (db) {
      const rawNum = po.orderNumber || po.poNumber || String(po._id).slice(-4);
      const cleanNum = String(rawNum).replace(/^[A-Za-z]+-/, '');
      const grnNumber = `GRN-${cleanNum.toUpperCase()}`;

      const totalQty = (po.lineItems || []).reduce((acc: number, l: any) => acc + (Number(l.quantity) || 0), 0);

      grnDoc = {
        _id: new mongoose.Types.ObjectId(),
        grnNumber,
        receiveNumber: grnNumber,
        poNumber: po.orderNumber || po.poNumber || `PO-${String(po._id).slice(-4)}`,
        purchaseOrderId: po._id,
        vendor: po.vendorId || po.vendor,
        vendorName: po.vendorName || (typeof po.vendor === 'string' ? po.vendor : 'Supplier'),
        warehouse: po.warehouse || 'Primary Warehouse',
        warehouseName: po.warehouseName || (typeof po.warehouse === 'string' ? po.warehouse : 'Primary Warehouse'),
        receivedQty: totalQty || 1,
        qcStatus: 'QC Passed',
        status: 'Received',
        stockApplied: true,
        date: new Date().toISOString().split('T')[0],
        receiveDate: new Date(),
        items: (po.lineItems || []).map((l: any) => ({
          sku: l.sku || '',
          name: l.itemName || l.item || l.description || 'Item',
          ordered: Number(l.quantity) || 1,
          received: Number(l.quantity) || 1,
          accepted: Number(l.quantity) || 1,
          rejected: 0,
          unitPrice: Number(l.unitPrice || l.rate) || 0
        })),
        companyId: po.companyId,
        orgId: po.orgId,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await db.collection('purchasereceives').insertOne(grnDoc);
    }

    res.status(200).json({
      success: true,
      message: `Items received into warehouse stock. Inbound GRN generated successfully!`,
      data: {
        po,
        purchaseReceive: grnDoc
      }
    });
  } catch (error) {
    next(error);
  }
};

