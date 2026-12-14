import { hasEntitledFeature } from '../middlewares/hrmsAuth';
import { VendorAdvance, resolveAdvanceApproval } from '../../domains/books/services/VendorAdvanceService';
import { getEntitlementsByProduct, getActiveWorkspaceProducts } from '../middlewares/entitlements';
import { lockAccountingState } from '../../domains/books/services/accountingState';
import { postMatchedVendorCredit } from '../../domains/books/services/MatchedVendorCreditService';
import { postMatchedVendorPayment } from '../../domains/books/services/MatchedVendorPaymentService';
import { postMatchedVendorBill } from '../../domains/books/services/PurchaseBillMatchingService';
import mongoose from 'mongoose';
import { requestContext } from '../../context';
import { ApprovalRule, IApprovalRule } from '../models/ApprovalRule';
import { ApprovalRequest, IApprovalRequest } from '../models/ApprovalRequest';
import { Role } from '../../domains/core/models/Role';
import { UserOrganization } from '../../domains/core/models/UserOrganization';
import Item from '../../domains/inventory/models/Item';
import { PostingEngine } from '../../domains/books/services/PostingEngine';
import { NotificationService } from './NotificationService';
import Invoice from '../../domains/billing/models/Invoice';
import Bill from '../../domains/inventory/models/Bill';
import SalesOrder from '../../domains/billing/models/SalesOrder';
import PurchaseOrder from '../../domains/inventory/models/PurchaseOrder';
import { lockPurchasingVendor } from '../../domains/inventory/services/VendorMasterService';
import Expense from '../../domains/books/models/Expense';
import { postCustomerCredit } from '../../domains/billing/services/CustomerCreditDocument';
import CreditNote from '../../domains/billing/models/CreditNote';
import VendorCredit from '../../domains/inventory/models/VendorCredit';
import InventoryAdjustment from '../../domains/inventory/models/InventoryAdjustment';
import { postInventoryAdjustment } from '../../domains/inventory/services/InventoryAdjustmentService';
import Quote from '../../domains/billing/models/Quote';
import DeliveryChallan from '../../domains/inventory/models/DeliveryChallan';
import TransferOrder from '../../domains/inventory/models/TransferOrder';
import PaymentMade from '../../domains/books/models/PaymentMade';
import { Journal } from '../../domains/books/models/Journal';
import { LedgerService } from '../../domains/books/services/ledgerService';
import { resolveManualJournalAccounts } from '../../domains/books/services/manualJournalAccounts';
import { lockSalesOrderBilling, postShipmentInvoice, shipmentBillingError } from '../../domains/billing/services/ShipmentInvoiceService';

export const SUPPORTED_APPROVAL_MODULES = [
  { id: 'invoices', label: 'Invoices', model: 'Invoice' },
  { id: 'sales_orders', label: 'Sales Orders', model: 'SalesOrder' },
  { id: 'quotes', label: 'Quotes & Estimates', model: 'Quote' },
  { id: 'delivery_challans', label: 'Delivery Challans', model: 'DeliveryChallan' },
  { id: 'credit_notes', label: 'Credit Notes', model: 'CreditNote' },
  { id: 'bills', label: 'Bills & Vendor Invoices', model: 'Bill' },
  { id: 'purchase_orders', label: 'Purchase Orders', model: 'PurchaseOrder' },
  { id: 'vendor_credits', label: 'Vendor Credits / Debit Notes', model: 'VendorCredit' },
  { id: 'payments_made', label: 'Payments Made', model: 'BooksPaymentMade' },
  { id: 'expenses', label: 'Expenses & Reimbursements', model: 'Expense' },
  { id: 'transfer_orders', label: 'Inter-Warehouse Transfers', model: 'BooksTransferOrder' },
  { id: 'inventory_adjustments', label: 'Inventory Adjustments', model: 'InventoryAdjustment' },
  { id: 'manual_journals', label: 'Manual Journals (General Ledger)', model: 'Journal' },
];

export class ApprovalWorkflowService {

  /**
   * Universal helper to extract multi-tenant orgId, user, role, and role hierarchy from any Express request.
   */
  static async resolveUserContext(req: any): Promise<{
    orgId: string;
    user: any;
    userId: string;
    userRole: any;
    roleId?: string;
  }> {
    const orgId = req.org?._id?.toString() || req.headers?.['x-org-id'] || requestContext.getStore()?.orgId || req.body?.companyId || req.body?.orgId;
    const user = req.user;
    const userId = user?._id?.toString() || user?.id || req.userId;
    let userRole = req.role;
    let roleId = userRole?._id?.toString() || userRole?.toString();

    if (!userRole && userId && orgId) {
      const conditions: any[] = [];
      if (mongoose.isValidObjectId(userId)) conditions.push({ userId: new mongoose.Types.ObjectId(userId) });
      conditions.push({ userId: userId.toString() });
      if (user?.email) {
        conditions.push({ email: user.email.toLowerCase() });
      }
      const userOrg = await UserOrganization.findOne({ orgId, $or: conditions }).populate({ path: 'roleId', match: { orgId } }).lean();
      if (userOrg?.roleId) {
        userRole = userOrg.roleId;
        roleId = (userOrg.roleId as any)._id?.toString();
      }
    }

    return { orgId, user, userId, userRole, roleId };
  }

  /**
   * Get active approval rule for a specific module in an org.
   */
  static async getModuleRule(orgId: string, module: string): Promise<IApprovalRule | null> {
    return ApprovalRule.findOne({ orgId, module });
  }

  /**
   * Set/update approval rule for a module in an org.
   */
  static async setModuleRule(
    orgId: string,
    module: string,
    data: {
      thresholdAmount?: number;
      autoApproveBelowThreshold?: boolean;
      requireParentRoleApproval?: boolean;
      approverRoles?: string[];
      isActive?: boolean;
    }
  ): Promise<IApprovalRule> {
    const updated = await ApprovalRule.findOneAndUpdate(
      { orgId, module },
      {
        $set: {
          orgId,
          module,
          thresholdAmount: Number(data.thresholdAmount || 0),
          autoApproveBelowThreshold: data.autoApproveBelowThreshold !== false,
          requireParentRoleApproval: data.requireParentRoleApproval !== false,
          approverRoles: data.approverRoles || [],
          isActive: data.isActive !== false,
        }
      },
      { upsert: true, new: true }
    );
    return updated;
  }

  /**
   * Get all approval rules configured for this organization.
   */
  static async getAllModuleRules(orgId: string) {
    const existingRules = await ApprovalRule.find({ orgId }).lean();
    const rulesMap = new Map(existingRules.map(r => [r.module, r]));

    return SUPPORTED_APPROVAL_MODULES.map(m => {
      const existing = rulesMap.get(m.id);
      return {
        module: m.id,
        label: m.label,
        thresholdAmount: existing?.thresholdAmount ?? 0,
        autoApproveBelowThreshold: existing?.autoApproveBelowThreshold ?? true,
        requireParentRoleApproval: existing?.requireParentRoleApproval ?? true,
        approverRoles: existing?.approverRoles ?? [],
        isActive: existing?.isActive ?? false,
      };
    });
  }

  /**
   * Evaluate whether a transaction needs approval.
   */
  static async evaluateApprovalNeed(
    orgId: string,
    module: string,
    amount: number,
    user: any,
    userRole: any
  ): Promise<{ requiresApproval: boolean; reason?: string; parentRoleId?: string; approverRoles?: string[] }> {
    // Admin, Owner, or Workspace Owner always bypass approval (they self-approve)
    const isAdmin = user?.isWorkspaceOwner === true || user?.isAdmin === true || (user?.workspaceRoleResolved !== true && (user?.role === 'Admin' || user?.role === 'Owner' || userRole?.name === 'Admin'));
    if (isAdmin) {
      return { requiresApproval: false, reason: 'Administrator auto-approved' };
    }

    const rule = await this.getModuleRule(orgId, module);
    // If approval workflow is disabled for this module
    if (!rule || !rule.isActive) {
      return { requiresApproval: false, reason: 'Approval workflow disabled for this module' };
    }

    // Dynamic threshold evaluation (set by Admin/Manager)
    const threshold = Number(rule.thresholdAmount || 0);
    if (threshold > 0 && amount < threshold && rule.autoApproveBelowThreshold) {
      return { requiresApproval: false, reason: `Amount (${amount}) is below auto-approval threshold (${threshold})` };
    }

    // Determine parent role from creator's role
    const parentRoleId = userRole?.parentRoleId?.toString() || null;

    return {
      requiresApproval: true,
      parentRoleId: parentRoleId || undefined,
      approverRoles: rule.approverRoles || [],
      reason: `Amount (${amount}) exceeds threshold (${threshold}) or requires manager approval`,
    };
  }

  /**
   * Submit a document for approval.
   */
  static async submitForApproval(params: {
    orgId: string;
    module: string;
    documentId: string;
    documentNumber?: string;
    amount?: number;
    customerOrVendorName?: string;
    requestedBy: string;
    requestedByName?: string;
    creatorRoleId?: string;
  }, session?: mongoose.ClientSession) {
    const { orgId, module, documentId, documentNumber, amount, customerOrVendorName, requestedBy, requestedByName, creatorRoleId } = params;

    if (!session && module === 'invoices' && await Invoice.exists({ _id: documentId, orgId, shipmentId: { $exists: true } })) {
      throw shipmentBillingError('Submit the invoice from its shipment so quantities and approval stay synchronized.');
    }

    let parentRoleId: string | undefined;
    if (creatorRoleId) {
      const role = await Role.findOne({ _id: creatorRoleId, orgId }).session(session ?? null).lean();
      if (role?.parentRoleId) {
        parentRoleId = role.parentRoleId.toString();
      }
    }

    const rule = await this.getModuleRule(orgId, module);

    const existingRequest = await ApprovalRequest.findOne({ orgId, module, entityId: documentId }).session(session ?? null);
    const isResubmission = existingRequest && existingRequest.status === 'Rejected';

    const request = await ApprovalRequest.findOneAndUpdate(
      { orgId, module, entityId: documentId },
      {
        $set: {
          orgId,
          module,
          entityId: documentId,
          documentNumber,
          amount: Number(amount || 0),
          customerOrVendorName,
          status: 'Pending',
          requestedBy,
          requestedByName,
          parentRoleId,
          approverRoles: rule?.approverRoles || [],
          comments: '',
          rejectionReason: '',
        },
        $push: {
          timeline: {
            action: isResubmission ? 'Re-submitted for Approval' : 'Submitted for Approval',
            actorId: requestedBy,
            actorName: requestedByName || 'User',
            role: 'Creator / Subordinate',
            timestamp: new Date(),
            comments: isResubmission ? 'Revised document parameters and re-submitted for manager review.' : 'Submitted for Manager approval & verification.',
            status: 'Pending'
          }
        }
      },
      { upsert: true, returnDocument: 'after', session }
    );

    if (!session) this.notifyApprovalSubmitted({
      orgId, module, documentId, documentNumber, amount, requestedByName
    });

    return request;
  }

  static notifyApprovalSubmitted(params: {
    orgId: string; module: string; documentId: string;
    documentNumber?: string; amount?: number; requestedByName?: string;
  }) {
    const { orgId, module, documentId, documentNumber, amount, requestedByName } = params;
    NotificationService.notifyAdmins({
      orgId,
      type: 'approval_pending',
      title: `Approval Pending: ${documentNumber || documentId}`,
      message: `${requestedByName || 'A team member'} submitted ${module.replace(/_/g, ' ')} (${documentNumber || documentId}, Amount: ${Number(amount || 0)}) for approval.`,
      module,
      entityId: String(documentId),
      entityNumber: documentNumber,
      link: `/books/approvals`,
      sendAdminEmail: true,
      emailSubject: `Approval Required: ${documentNumber || module}`,
      emailDetails: [
        { label: 'Module', value: module.replace(/_/g, ' ') },
        { label: 'Document #', value: String(documentNumber || documentId) },
        { label: 'Submitted By', value: String(requestedByName || 'User') },
        { label: 'Amount', value: String(Number(amount || 0)) },
      ],
    }).catch(() => {});

  }

  /**
   * Verify if the given user is authorized to approve this request.
   * Security Guarantee: A parent role (manager) can ONLY approve/reject subordinate requests;
   * they do NOT gain admin rights or access to settings.
   */
  static canUserApprove(request: IApprovalRequest, user: any, userRole: any): boolean {
    if (!request || request.status !== 'Pending') return false;

    // 1. Admin or Owner has override approval authority
    if (user?.isWorkspaceOwner === true || user?.isAdmin === true || (user?.workspaceRoleResolved !== true && (user?.role === 'Admin' || user?.role === 'Owner' || userRole?.name === 'Admin'))) {
      return true;
    }

    const userRoleId = userRole?._id?.toString() || userRole?.toString();
    if (!userRoleId) return false;

    // 2. Direct Parent Role of the creator (e.g. Accounts Manager approving Junior Accountant)
    if (request.parentRoleId && request.parentRoleId === userRoleId) {
      return true;
    }

    // 3. Role explicitly in approverRoles list
    if (request.approverRoles && request.approverRoles.includes(userRoleId)) {
      return true;
    }

    return false;
  }

  /**
   * Approve a transaction and execute all cross-domain operations:
   * 1. Status -> 'Approved' / 'Sent' / 'Open'
   * 2. Double-Entry Accounting (PostingEngine)
   * 3. Inventory Stock Deduction / Addition (Item.stock & currentStock)
   */
  static async approveTransaction(params: {
    orgId: string;
    module: string;
    documentId: string;
    approverUser: any;
    approverRole: any;
    comments?: string;
  }) {
    const { orgId, module, documentId, approverUser, approverRole, comments } = params;

    const request = await ApprovalRequest.findOne({ orgId, module, entityId: documentId });
    if (!request) {
      throw new Error('Approval request not found');
    }

    if (module === 'invoices' && await Invoice.exists({ _id: documentId, orgId, shipmentId: { $exists: true } })) {
      return this.resolveShipmentInvoiceApproval(params, 'Approved');
    }
    if (module === 'manual_journals') return this.resolveManualJournalApproval(params, 'Approved');
    if (module === 'credit_notes') return this.resolveCustomerCreditApproval(params, 'Approved');
    if (module === 'purchase_orders') return this.resolvePurchaseOrderApproval(params, 'Approved');
    if (module === 'inventory_adjustments') return this.resolveInventoryAdjustmentApproval(params, 'Approved');

    if (!this.canUserApprove(request, approverUser, approverRole)) {
      throw new Error('You do not have permission to approve this transaction');
    }

    if (module === 'bills' && await Bill.exists({ _id: documentId, orgId, matchedReceiptBill: true })) {
      return this.resolveMatchedPurchaseApproval(params, 'Approved', 'bills');
    }
    if (module === 'payments_made' && (await PaymentMade.exists({ _id: documentId, orgId, managedBillSettlement: true }) || await VendorAdvance.exists({ _id: documentId, orgId }))) {
      return this.resolveMatchedPurchaseApproval(params, 'Approved', 'payments_made');
    }
    if (module === 'vendor_credits' && await VendorCredit.exists({ _id: documentId, orgId, managedSettlement: true })) {
      return this.resolveMatchedPurchaseApproval(params, 'Approved', 'vendor_credits');
    }

    if (module === 'inventory_adjustments') {
      await postInventoryAdjustment(orgId, documentId, {
        userId: approverUser._id?.toString() || approverUser.id,
        name: approverUser.displayName || approverUser.name || approverUser.email || 'Approver',
        role: approverRole?.name || 'Manager / Approver'
      });
    }

    request.status = 'Approved';
    request.approvedBy = approverUser._id?.toString() || approverUser.id;
    request.approvedByName = approverUser.displayName || approverUser.name || approverUser.email;
    request.comments = comments || 'Approved';
    request.timeline = request.timeline || [];
    request.timeline.push({
      action: 'Approved',
      actorId: approverUser._id?.toString() || approverUser.id,
      actorName: approverUser.displayName || approverUser.name || approverUser.email || 'Priya Verma (Finance Manager)',
      role: 'Manager / Approver',
      timestamp: new Date(),
      comments: comments || 'Verified line items, pricing, and commercial terms. Approved for execution.',
      status: 'Approved'
    });
    if (module === 'payments_made' || module === 'vendor_credits') request.$where = { status: 'Pending' };
    await request.save();

    NotificationService.notifyUser({
      orgId,
      recipientUserId: request.requestedBy,
      type: 'approval_approved',
      title: `Approved: ${request.documentNumber || documentId}`,
      message: `${request.module.replace(/_/g, ' ')} #${request.documentNumber || documentId} was approved by ${request.approvedByName || 'Approver'}.`,
      module,
      entityId: String(documentId),
      entityNumber: request.documentNumber,
      link: `/books/approvals`,
      sendEmail: true,
    }).catch(() => {});

    // Execute Module-Specific Operations
    switch (module) {
      case 'invoices': {
        const invoice = await Invoice.findById(documentId);
        if (!invoice) throw new Error('Invoice not found');
        invoice.status = 'Open';
        (invoice as any).approvalStatus = 'Approved';
        (invoice as any).postingStatus = 'Posted';
        if (!(invoice as any).dispatchStatus) {
          (invoice as any).dispatchStatus = 'Not Sent';
        }
        await invoice.save();

        // 1. Stock Deduction for physical Goods
        if (invoice.items && Array.isArray(invoice.items)) {
          for (const line of invoice.items) {
            if (line.item) {
              const itemDoc = await Item.findById(line.item);
              if (itemDoc && itemDoc.type !== 'service') {
                const qty = Number(line.quantity || 0);
                await Item.findByIdAndUpdate(line.item, {
                  $inc: { stock: -qty, currentStock: -qty, stockQuantity: -qty }
                });
              }
            }
          }
        }

        // 2. Double-Entry General Ledger Posting
        const payload = {
          invoiceId: invoice._id.toString(),
          companyId: orgId,
          customerId: invoice.customer?._id?.toString() || invoice.customer?.toString(),
          subTotal: invoice.subTotal || 0,
          taxTotal: invoice.taxTotal || 0,
          grandTotal: invoice.total || 0,
          invoiceDate: invoice.invoiceDate,
          invoiceNumber: invoice.invoiceNumber
        };
        await PostingEngine.handleEvent('INVOICE_APPROVED', payload);
        break;
      }

      case 'bills': {
        const bill = await Bill.findById(documentId);
        if (!bill) throw new Error('Bill not found');
        bill.status = 'Open';
        bill.approvalStatus = 'Approved';
        await bill.save();

        // 1. Stock Addition for physical Goods
        const lineItems = bill.items || (bill as any).lineItems || [];
        for (const line of lineItems) {
          const itemId = line.item || line.itemId;
          if (itemId) {
            const itemDoc = await Item.findById(itemId);
            if (itemDoc && itemDoc.type !== 'service') {
              const qty = Number(line.quantity || 0);
              await Item.findByIdAndUpdate(itemId, {
                $inc: { stock: qty, currentStock: qty, stockQuantity: qty }
              });
            }
          }
        }

        // 2. Double-Entry Posting
        const payload = {
          billId: bill._id.toString(),
          companyId: orgId,
          vendorId: bill.vendorId?.toString(),
          subTotal: bill.subTotal || 0,
          taxTotal: bill.taxTotal || 0,
          grandTotal: bill.total || 0,
          billDate: bill.billDate,
          billNumber: bill.billNumber
        };
        await PostingEngine.handleEvent('BILL_APPROVED', payload);
        break;
      }

      case 'sales_orders': {
        const so = await SalesOrder.findById(documentId);
        if (!so) throw new Error('Sales Order not found');
        so.status = 'Confirmed';
        (so as any).approvalStatus = 'Approved';
        await so.save();

        // Increment committedStock for items in the confirmed order
        if (so.items && Array.isArray(so.items)) {
          for (const line of so.items) {
            if (line.item) {
              const qty = Number(line.quantity || 0);
              await Item.findByIdAndUpdate(line.item, {
                $inc: { committedStock: qty }
              });
            }
          }
        }
        break;
      }

      case 'purchase_orders': {
        const po = await PurchaseOrder.findById(documentId);
        if (!po) throw new Error('Purchase Order not found');
        po.status = 'Issued';
        po.approvalStatus = 'Approved';
        await po.save();
        break;
      }

      case 'quotes': {
        const quote = await Quote.findById(documentId);
        if (!quote) throw new Error('Quote not found');
        (quote as any).approvalStatus = 'Approved';
        await quote.save();
        break;
      }

      case 'delivery_challans': {
        const dc = await DeliveryChallan.findById(documentId);
        if (!dc) throw new Error('Delivery Challan not found');
        dc.status = 'Delivered';
        (dc as any).approvalStatus = 'Approved';
        await dc.save();

        // Deduct physical inventory
        if (dc.items && Array.isArray(dc.items)) {
          for (const line of dc.items) {
            if (line.item) {
              const itemDoc = await Item.findById(line.item);
              if (itemDoc && itemDoc.type !== 'service') {
                const qty = Number(line.quantity || 0);
                await Item.findByIdAndUpdate(line.item, {
                  $inc: { stock: -qty, currentStock: -qty, stockQuantity: -qty }
                });
              }
            }
          }
        }

        // Post COGS & Inventory Asset
        await PostingEngine.handleEvent('DELIVERY_CHALLAN_ISSUED', {
          challanId: dc._id.toString(),
          companyId: orgId,
          total: dc.total || 0
        });
        break;
      }

      case 'transfer_orders': {
        const to = await TransferOrder.findById(documentId);
        if (!to) throw new Error('Transfer Order not found');
        to.status = 'Draft';
        (to as any).approvalStatus = 'Approved';
        await to.save();
        break;
      }

      case 'payments_made': {
        const pm = await PaymentMade.findById(documentId);
        if (!pm) throw new Error('Payment Made not found');
        pm.status = 'Closed';
        (pm as any).approvalStatus = 'Approved';
        await pm.save();

        await PostingEngine.handleEvent('PAYMENT_MADE', {
          paymentId: pm._id.toString(),
          companyId: orgId,
          vendorId: pm.vendorId?.toString(),
          amount: pm.amount,
          paymentMode: pm.paymentMode,
          paidThrough: pm.paidThrough,
          referenceNumber: pm.referenceNumber
        });
        break;
      }

      case 'credit_notes': {
        const cn = await CreditNote.findById(documentId);
        if (!cn) throw new Error('Credit Note not found');
        cn.status = 'Open';
        (cn as any).approvalStatus = 'Approved';
        await cn.save();

        const payload = {
          creditNoteId: cn._id.toString(),
          companyId: orgId,
          customerId: cn.customer?.toString(),
          subTotal: cn.subTotal || 0,
          taxTotal: (cn as any).taxTotal || 0,
          total: cn.total || 0,
          creditNoteNumber: cn.creditNoteNumber,
          date: cn.creditNoteDate
        };
        await PostingEngine.handleEvent('CREDIT_NOTE_APPROVED', payload);
        break;
      }

      case 'vendor_credits': {
        const vc = await VendorCredit.findById(documentId);
        if (!vc) throw new Error('Vendor Credit not found');
        vc.status = 'Open';
        vc.approvalStatus = 'Approved';
        await vc.save();

        // Deduct returned items to vendor
        if (vc.items && Array.isArray(vc.items)) {
          for (const line of vc.items) {
            if (line.item) {
              const qty = Number(line.quantity || 0);
              await Item.findByIdAndUpdate(line.item, {
                $inc: { stock: -qty, currentStock: -qty, stockQuantity: -qty }
              });
            }
          }
        }

        const payload = {
          creditId: vc._id.toString(),
          companyId: orgId,
          vendorId: vc.vendorId?.toString(),
          total: vc.total || 0
        };
        await PostingEngine.handleEvent('VENDOR_CREDIT_APPROVED', payload);
        break;
      }

      case 'expenses': {
        const exp = await Expense.findById(documentId);
        if (!exp) throw new Error('Expense not found');
        exp.status = exp.paidThroughAccount ? 'Paid' : 'Approved';
        exp.approvalStatus = 'Approved';
        await exp.save();

        const payload = {
          expenseId: exp._id.toString(),
          companyId: orgId,
          amount: exp.amount,
          vendorId: exp.vendorId?.toString(),
          isPaid: !!exp.paidThroughAccount,
          accountId: exp.accountId?.toString(),
          paidThroughAccountId: exp.paidThroughAccount?.toString()
        };
        await PostingEngine.handleEvent('EXPENSE_APPROVED', payload);
        break;
      }

      case 'inventory_adjustments': {
        await PostingEngine.handleEvent('INVENTORY_ADJUSTMENT', { adjustmentId: documentId, companyId: orgId });
        break;
      }

      case 'manual_journals': {
        const journal = await Journal.findById(documentId);
        if (!journal) throw new Error('Journal not found');
        journal.status = 'Published';
        (journal as any).approvalStatus = 'Approved';
        await journal.save();

        const ledgerLines = (journal.lineItems as any[]).map((l: any) => ({
          accountId: l.account,
          debit: l.debits || 0,
          credit: l.credits || 0,
          contactId: l.contact || undefined
        }));
        await LedgerService.postTransaction(
          orgId,
          journal._id.toString(),
          'Manual Journal',
          journal.date || new Date(),
          ledgerLines
        );
        break;
      }

      default:
        console.warn(`[ApprovalWorkflowService] Unhandled module: ${module}`);
    }

    return request;
  }

  /**
   * Reject a transaction.
   */
  static async rejectTransaction(params: {
    orgId: string;
    module: string;
    documentId: string;
    approverUser: any;
    approverRole: any;
    reason: string;
  }) {
    const { orgId, module, documentId, approverUser, approverRole, reason } = params;

    const request = await ApprovalRequest.findOne({ orgId, module, entityId: documentId });
    if (!request) {
      throw new Error('Approval request not found');
    }

    if (module === 'invoices' && await Invoice.exists({ _id: documentId, orgId, shipmentId: { $exists: true } })) {
      return this.resolveShipmentInvoiceApproval(params, 'Rejected');
    }
    if (module === 'manual_journals') return this.resolveManualJournalApproval(params, 'Rejected');
    if (module === 'credit_notes') return this.resolveCustomerCreditApproval(params, 'Rejected');
    if (module === 'purchase_orders') return this.resolvePurchaseOrderApproval(params, 'Rejected');
    if (module === 'inventory_adjustments') return this.resolveInventoryAdjustmentApproval(params, 'Rejected');

    if (!this.canUserApprove(request, approverUser, approverRole)) {
      throw new Error('You do not have permission to reject this transaction');
    }

    if (module === 'bills' && await Bill.exists({ _id: documentId, orgId, matchedReceiptBill: true })) {
      return this.resolveMatchedPurchaseApproval(params, 'Rejected', 'bills');
    }
    if (module === 'payments_made' && (await PaymentMade.exists({ _id: documentId, orgId, managedBillSettlement: true }) || await VendorAdvance.exists({ _id: documentId, orgId }))) {
      return this.resolveMatchedPurchaseApproval(params, 'Rejected', 'payments_made');
    }
    if (module === 'vendor_credits' && await VendorCredit.exists({ _id: documentId, orgId, managedSettlement: true })) {
      return this.resolveMatchedPurchaseApproval(params, 'Rejected', 'vendor_credits');
    }

    request.status = 'Rejected';
    request.approvedBy = approverUser._id?.toString() || approverUser.id;
    request.approvedByName = approverUser.displayName || approverUser.name || approverUser.email;
    request.rejectionReason = reason;
    request.timeline = request.timeline || [];
    request.timeline.push({
      action: 'Rejected',
      actorId: approverUser._id?.toString() || approverUser.id,
      actorName: approverUser.displayName || approverUser.name || approverUser.email || 'Priya Verma (Finance Manager)',
      role: 'Manager / Approver',
      timestamp: new Date(),
      comments: reason,
      status: 'Rejected'
    });
    if (module === 'payments_made' || module === 'vendor_credits') request.$where = { status: 'Pending' };
    await request.save();

    NotificationService.notifyUser({
      orgId,
      recipientUserId: request.requestedBy,
      type: 'approval_rejected',
      title: `Rejected: ${request.documentNumber || documentId}`,
      message: `${request.module.replace(/_/g, ' ')} #${request.documentNumber || documentId} was rejected. Reason: ${reason}`,
      module,
      entityId: String(documentId),
      entityNumber: request.documentNumber,
      link: `/books/approvals`,
      sendEmail: true,
    }).catch(() => {});

    // Revert document status to Draft/Rejected
    switch (module) {
      case 'invoices':
        await Invoice.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'bills':
        await Bill.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'sales_orders':
        await SalesOrder.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'purchase_orders':
        await PurchaseOrder.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'quotes':
        await Quote.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'credit_notes':
        await CreditNote.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'vendor_credits':
        await VendorCredit.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'delivery_challans':
        await DeliveryChallan.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'transfer_orders':
        await TransferOrder.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'payments_made':
        await PaymentMade.findByIdAndUpdate(documentId, { status: 'Void', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'expenses':
        await Expense.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'inventory_adjustments':
        await InventoryAdjustment.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
      case 'manual_journals':
        await Journal.findByIdAndUpdate(documentId, { status: 'Draft', approvalStatus: 'Rejected', rejectionReason: reason });
        break;
    }

    return request;
  }

  private static async resolveInventoryAdjustmentApproval(params: {
    orgId: string; documentId: string; approverUser: any; approverRole: any; comments?: string; reason?: string;
  }, verdict: 'Approved' | 'Rejected') {
    const { orgId, documentId, approverUser, approverRole } = params;
    const actorId = String(approverUser._id || approverUser.id || '');
    if (!actorId) throw new Error('Verified approver is required');
    const company = await mongoose.connection.collection<any>('companyprofiles').findOne({ _id: mongoose.isValidObjectId(orgId) ? new mongoose.Types.ObjectId(orgId) : orgId });
    if (!company?.subdomain) throw new Error('Verified workspace subdomain is required for approval');
    const inventory = await getEntitlementsByProduct(company.subdomain, 'inventory', false);
    if (inventory.status !== 200 || inventory.data?.entitled !== true || inventory.data.subscription?.locked || String(inventory.data.company?.id) !== orgId || !getActiveWorkspaceProducts(inventory.data.products).includes('inventory')) throw new Error('Inventory entitlement is unavailable for adjustment approval');
    const books = await getEntitlementsByProduct(company.subdomain, 'accounts', false);
    const booksEnabled = books.status === 200 && books.data?.entitled === true && !books.data.subscription?.locked && String(books.data.company?.id) === orgId && getActiveWorkspaceProducts(books.data.products).includes('accounts');
    return mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const approval = await ApprovalRequest.findOne({ orgId, module: 'inventory_adjustments', entityId: documentId }).session(session);
      const doc = await InventoryAdjustment.findOne({ _id: documentId, orgId }).session(session);
      if (!approval || !doc) throw new Error('Scoped stock adjustment approval not found');
      if (approval.status === verdict && doc.approvalStatus === verdict) return approval;
      if (approval.status !== 'Pending' || !this.canUserApprove(approval, approverUser, approverRole) || doc.status !== 'Draft' || doc.approvalStatus !== 'Pending') throw new Error('Stock adjustment is no longer available for this approval');
      if (Math.round(Number(approval.amount) * 100) !== Math.round(Number(doc.totalValue) * 100)) throw new Error('Adjustment value changed after submission');
      const actorName = approverUser.displayName || approverUser.name || approverUser.email || actorId;
      if (verdict === 'Approved') await postInventoryAdjustment(orgId, documentId, { userId: actorId, name: actorName, role: approverRole?.name || 'Approver' }, { session, booksEnabled });
      else { if (!params.reason?.trim()) throw new Error('Enter a rejection reason'); doc.approvalStatus = 'Rejected'; await doc.save({ session }); }
      approval.status = verdict; approval.approvedBy = actorId; approval.approvedByName = actorName;
      if (verdict === 'Rejected') approval.rejectionReason = params.reason;
      else approval.comments = params.comments || 'Approved';
      approval.timeline.push({ action: verdict, actorId, actorName, role: approverRole?.name || 'Approver', timestamp: new Date(), comments: params.reason || params.comments || verdict, status: verdict });
      return approval.save({ session });
    });
  }

  private static async resolvePurchaseOrderApproval(params: {
    orgId: string; documentId: string; approverUser: any; approverRole: any;
    comments?: string; reason?: string;
  }, verdict: 'Approved' | 'Rejected') {
    const { orgId, documentId, approverUser, approverRole } = params;
    return mongoose.connection.transaction(async session => {
      const po = await PurchaseOrder.findOneAndUpdate({ _id: documentId, orgId },
        { $inc: { approvalRevision: 1 } }, { session, returnDocument: 'after' });
      const approval = await ApprovalRequest.findOne({ orgId, module: 'purchase_orders', entityId: documentId }).session(session);
      if (!po || !approval) throw new Error('Purchase order approval not found in this workspace');
      if (approval.status === verdict && po.approvalStatus === verdict) return approval;
      if (!this.canUserApprove(approval, approverUser, approverRole)) throw new Error('You do not have permission to resolve this purchase order approval');
      if (po.status !== 'Draft' || po.approvalStatus !== 'Pending' ||
        (po as any).receiptRevision > 0 || (po as any).billRevision > 0) throw new Error('Reconcile the purchase order state before approval');
      if (Math.round(Number(approval.amount) * 100) !== Math.round(Number(po.poType === 'Blanket' ? po.blanketDetails?.maxAmount : po.totalAmount) * 100)) throw new Error('The purchase order approval amount changed after submission');
      const actorId = String(approverUser?._id || approverUser?.id || '');
      if (!actorId) throw new Error('An authenticated approver is required');
      if (verdict === 'Rejected' && !params.reason?.trim()) throw new Error('Enter a rejection reason');
      po.status = verdict === 'Approved' ? 'Issued' : 'Draft';
      if (verdict === 'Approved') await lockPurchasingVendor(orgId, String(po.vendorId), session, true);
      po.approvalStatus = verdict;
      await po.save({ session });
      approval.status = verdict;
      approval.approvedBy = actorId;
      approval.approvedByName = approverUser.displayName || approverUser.name || approverUser.email || actorId;
      const comments = (verdict === 'Approved' ? params.comments : params.reason) || verdict;
      if (verdict === 'Approved') approval.comments = comments;
      else approval.rejectionReason = comments;
      approval.timeline = approval.timeline || [];
      approval.timeline.push({ action: verdict, actorId, actorName: approval.approvedByName,
        role: approverRole?.name || 'Approver', timestamp: new Date(), comments, status: verdict });
      return approval.save({ session });
    });
  }

  private static async resolveManualJournalApproval(params: {
    orgId: string; documentId: string; approverUser: any; approverRole: any; reason?: string; comments?: string;
  }, verdict: 'Approved' | 'Rejected') {
    const { orgId, documentId, approverUser, approverRole } = params;
    return mongoose.connection.transaction(async session => {
      const approval = await ApprovalRequest.findOne({ orgId, module: 'manual_journals', entityId: documentId }).session(session);
      if (!approval) throw new Error('Approval request not found');
      const actorId = String(approverUser._id || approverUser.id);
      if (approval.status === verdict && String(approval.approvedBy) === actorId) return approval;
      if (!this.canUserApprove(approval, approverUser, approverRole)) throw new Error('This journal approval is unavailable or you do not have permission');
      const journal = await Journal.findOne({ _id: documentId, orgId, status: 'Draft', approvalStatus: { $in: ['Pending', null] } }).session(session);
      if (!journal) throw new Error('The journal is no longer awaiting approval');
      if (verdict === 'Approved') {
        const debit = journal.lineItems.reduce((sum: number, line: any) => sum + line.debits, 0);
        const credit = journal.lineItems.reduce((sum: number, line: any) => sum + line.credits, 0);
        if (!Number.isFinite(debit) || debit <= 0 || Math.round(debit * 100) !== Math.round(credit * 100) ||
          journal.lineItems.some((line: any) => !line.account || !Number.isFinite(line.debits) || !Number.isFinite(line.credits) || line.debits < 0 || line.credits < 0 || (line.debits && line.credits))) {
          throw new Error('Reconcile journal lines before approval');
        }
        await resolveManualJournalAccounts(orgId, journal.lineItems, session);
        await LedgerService.postTransaction(orgId, documentId, 'Manual Journal', journal.date,
          journal.lineItems.map((line: any) => ({ accountId: line.account, debit: line.debits, credit: line.credits, contactId: line.contact })), { session });
        journal.status = 'Published';
      } else if (!params.reason?.trim()) throw new Error('Enter a rejection reason');
      journal.approvalStatus = verdict;
      await journal.save({ session });
      approval.status = verdict;
      approval.approvedBy = actorId;
      const comments = (verdict === 'Approved' ? params.comments : params.reason) || verdict;
      if (verdict === 'Approved') approval.comments = comments;
      else approval.rejectionReason = comments;
      approval.timeline.push({ action: verdict, actorId, actorName: approverUser.name || approverUser.email || 'Approver',
        role: approverRole?.name || 'Approver', timestamp: new Date(), comments, status: verdict });
      return approval.save({ session });
    });
  }

  private static async resolveShipmentInvoiceApproval(params: {
    orgId: string; documentId: string; approverUser: any; approverRole: any;
    reason?: string; comments?: string;
  }, verdict: 'Approved' | 'Rejected') {
    const { orgId, documentId, approverUser, approverRole } = params;
    return mongoose.connection.transaction(async session => {
      const approval = await ApprovalRequest.findOne({ orgId, module: 'invoices', entityId: documentId }).session(session);
      if (!approval) throw shipmentBillingError('Approval request not found.', 404);
      if (approval.status === verdict && String(approval.approvedBy) === String(approverUser._id || approverUser.id)) return approval;
      if (!this.canUserApprove(approval, approverUser, approverRole)) {
        throw shipmentBillingError('This approval is unavailable or you do not have permission.', 403);
      }
      const isAdmin = approverUser.isAdmin || approverUser.isWorkspaceOwner || ['Admin', 'Owner'].includes(approverUser.role);
      if (!isAdmin && String(approval.requestedBy) === String(approverUser._id || approverUser.id)) {
        throw shipmentBillingError('A different authorized user must review this shipment invoice.', 403);
      }
      const invoice = await Invoice.findOne({ _id: documentId, orgId, shipmentId: { $exists: true },
        status: 'Pending Approval', approvalStatus: 'Pending', postingStatus: 'Draft' }).session(session);
      if (!invoice?.salesOrderId) throw shipmentBillingError('This invoice is no longer awaiting approval.');
      if (!await lockSalesOrderBilling(orgId, String(invoice.salesOrderId), session)) {
        throw shipmentBillingError('The original sales order is unavailable.');
      }
      if (verdict === 'Approved') await postShipmentInvoice(orgId, invoice, session);
      else {
        if (!params.reason?.trim()) throw shipmentBillingError('Enter a rejection reason.', 400);
        invoice.status = 'Void';
        invoice.approvalStatus = 'Rejected';
        invoice.rejectionReason = params.reason.trim();
        invoice.balanceDue = 0;
        await invoice.save({ session });
      }
      const actorId = String(approverUser._id || approverUser.id);
      const actorName = approverUser.displayName || approverUser.name || approverUser.email || 'Approver';
      const comments = (verdict === 'Approved' ? params.comments : params.reason) || verdict;
      approval.status = verdict;
      approval.approvedBy = actorId;
      approval.approvedByName = actorName;
      if (verdict === 'Approved') approval.comments = comments;
      else approval.rejectionReason = comments;
      approval.timeline.push({ action: verdict, actorId, actorName, role: approverRole?.name || 'Approver',
        timestamp: new Date(), comments, status: verdict });
      return approval.save({ session });
    });
  }

  private static async resolveCustomerCreditApproval(params: {
    orgId: string; documentId: string; approverUser: any; approverRole: any; reason?: string; comments?: string;
  }, verdict: 'Approved' | 'Rejected') {
    const { orgId, documentId, approverUser, approverRole } = params;
    return mongoose.connection.transaction(async session => {
      const approval = await ApprovalRequest.findOne({ orgId, module: 'credit_notes', entityId: documentId }).session(session);
      const actorId = String(approverUser._id || approverUser.id);
      if (!approval) throw new Error('Approval request not found');
      if (approval.status === verdict && String(approval.approvedBy) === actorId) return approval;
      if (approval.status !== 'Pending' || !this.canUserApprove(approval, approverUser, approverRole)) throw new Error('Credit approval is unavailable or you do not have permission');
      const credit = await CreditNote.findOne({ _id: documentId, orgId, status: 'Draft', approvalStatus: 'Pending' }).session(session);
      if (!credit) throw new Error('Credit is no longer awaiting approval');
      if (verdict === 'Approved') await postCustomerCredit(orgId, credit, session);
      else {
        if (!params.reason?.trim()) throw new Error('Enter a rejection reason');
        credit.approvalStatus = 'Rejected';
      }
      await credit.save({ session });
      approval.status = verdict; approval.approvedBy = actorId;
      approval.approvedByName = approverUser.name || approverUser.email || actorId;
      const comments = (verdict === 'Approved' ? params.comments : params.reason) || verdict;
      if (verdict === 'Approved') approval.comments = comments; else approval.rejectionReason = comments;
      approval.timeline.push({ action: verdict, actorId, actorName: approval.approvedByName, role: approverRole?.name || 'Approver', timestamp: new Date(), comments, status: verdict });
      return approval.save({ session });
    });
  }

  private static async resolveMatchedPurchaseApproval(params: {
    orgId: string; documentId: string; approverUser: any; approverRole: any;
    reason?: string; comments?: string;
  }, verdict: 'Approved' | 'Rejected', module: 'bills' | 'payments_made' | 'vendor_credits') {
    const { orgId, documentId, approverUser, approverRole } = params;
    if (module === 'payments_made') {
      const company = await mongoose.connection.collection<any>('companyprofiles').findOne({ _id: mongoose.isValidObjectId(orgId) ? new mongoose.Types.ObjectId(orgId) : orgId });
      if (!company?.subdomain) throw new Error('Verified workspace subdomain is required for payment approval');
      const entitlement = await getEntitlementsByProduct(company.subdomain, 'accounts', false);
      if (entitlement.status !== 200 || entitlement.data?.entitled !== true || entitlement.data.subscription?.locked || String(entitlement.data.company?.id) !== orgId || !hasEntitledFeature(entitlement.data.features, 'accounts-purchases-payments-made')) throw new Error('Active Books supplier-payment feature is required for approval');
      if (approverUser.isAdmin !== true && approverUser.isWorkspaceOwner !== true && approverRole?.permissions?.books?.purchases?.payments_made?.approve !== true) throw new Error('Explicit Books supplier payment approval permission is required');
    }
    const request = await mongoose.connection.transaction(async session => {
      const approval = await ApprovalRequest.findOne({
        orgId, module, entityId: documentId, status: 'Pending'
      }).session(session);
      if (!approval || !this.canUserApprove(approval, approverUser, approverRole)) {
        throw new Error('This approval is unavailable or you do not have permission');
      }
      if (module === 'payments_made' && await VendorAdvance.exists({ _id: documentId, orgId }).session(session)) {
        const advance = await VendorAdvance.findOne({ _id: documentId, orgId }).session(session);
        if (Math.round((approval.amount || 0) * 100) !== advance.baseMinor) throw new Error('Advance amount changed after submission');
        await resolveAdvanceApproval(orgId, documentId, String(approverUser._id || approverUser.id), verdict, params.reason || params.comments || verdict, session);
      } else if (module === 'payments_made') {
        const payment = await PaymentMade.findOne({
          _id: documentId, orgId, managedBillSettlement: true, status: 'Open'
        }).session(session);
        if (!payment) throw new Error('This payment is no longer awaiting approval');
        if (payment.approvalAmount !== undefined && Math.round((approval.amount || 0) * 100) !== Math.round(payment.approvalAmount * 100)) throw new Error('Payment approval amount changed after submission');
        if (verdict === 'Approved') await postMatchedVendorPayment(orgId, payment, session);
        else { payment.status = 'Void'; payment.set('approvalStatus', 'Rejected'); payment.set('rejectionReason', params.reason); }
        await payment.save({ session });
      } else if (module === 'vendor_credits') {
        const credit = await VendorCredit.findOne({
          _id: documentId, orgId, managedSettlement: true, status: 'Draft', approvalStatus: 'Pending'
        }).session(session);
        if (!credit) throw new Error('This credit is no longer awaiting approval');
        if (verdict === 'Approved') await postMatchedVendorCredit(orgId, credit, session);
        else {
          credit.approvalStatus = 'Rejected';
          credit.rejectionReason = params.reason;
          credit.set('vendorCreditKey', undefined);
        }
        await credit.save({ session });
      } else {
        const bill = await Bill.findOne({ _id: documentId, orgId, matchedReceiptBill: true, status: 'Pending Approval' }).session(session);
        if (!bill) throw new Error('This matched bill is no longer awaiting approval');

        if (verdict === 'Approved') {
          await postMatchedVendorBill(orgId, bill, session);
          bill.status = 'Open';
        } else {
          bill.status = 'Draft';
          bill.rejectionReason = params.reason;
          bill.set('vendorInvoiceKey', undefined);
        }
        bill.approvalStatus = verdict;
        await bill.save({ session });
      }

      const actorId = approverUser._id?.toString() || approverUser.id;
      const name = approverUser.displayName || approverUser.name || approverUser.email;
      const comments = (verdict === 'Approved' ? params.comments : params.reason) || verdict;
      approval.status = verdict;
      approval.approvedBy = actorId;
      approval.approvedByName = name;
      if (verdict === 'Approved') approval.comments = comments;
      else approval.rejectionReason = comments;
      approval.timeline.push({
        action: verdict, actorId, actorName: name, role: approverRole?.name || 'Approver',
        timestamp: new Date(), comments, status: verdict
      });
      return approval.save({ session });
    });
    NotificationService.notifyUser({
      orgId, recipientUserId: request.requestedBy,
      type: verdict === 'Approved' ? 'approval_approved' : 'approval_rejected',
      title: verdict + ': ' + (request.documentNumber || documentId),
      message: (module === 'bills' ? 'Vendor bill ' : module === 'vendor_credits' ? 'Vendor credit ' : 'Vendor payment ') + (request.documentNumber || documentId) + ' was ' + verdict.toLowerCase() + '.',
      module, entityId: documentId, entityNumber: request.documentNumber, link: '/books/approvals', sendEmail: true
    }).catch(() => {});
    return request;
  }

  /**
   * Get pending approvals for the current user.
   */
  static async getPendingApprovals(orgId: string, user: any, userRole: any) {
    const allPending = await ApprovalRequest.find({ orgId, status: 'Pending' })
      .sort({ createdAt: -1 })
      .lean();

    return allPending.filter((req: any) => this.canUserApprove(req, user, userRole));
  }
}
