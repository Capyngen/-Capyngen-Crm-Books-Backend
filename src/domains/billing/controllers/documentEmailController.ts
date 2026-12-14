import { customerAccess } from '../services/CustomerWorkspaceAccess';
import { getCustomerReceivableStatement } from '../services/CustomerStatementService';
import { Request, Response } from 'express';
import { vendorAccess } from '../../inventory/services/VendorMasterService';
import { getVendorPayableStatement } from '../../inventory/services/VendorStatementService';
import mongoose from 'mongoose';
import Invoice from '../models/Invoice';
import Quote from '../models/Quote';
import SalesOrder from '../models/SalesOrder';
import CreditNote from '../models/CreditNote';
import PaymentReceived from '../models/PaymentReceived';
import RecurringInvoice from '../models/RecurringInvoice';
import Customer from '../models/Customer';
import PurchaseOrder from '../../inventory/models/PurchaseOrder';
import DeliveryChallan from '../../inventory/models/DeliveryChallan';
import Bill from '../../inventory/models/Bill';
import Vendor from '../../inventory/models/Vendor';
import PaymentMade from '../../books/models/PaymentMade';
import { emailService } from '../../../core/services/emailService';
import { NotificationService } from '../../../core/services/NotificationService';
import { PostingEngine } from '../../books/services/PostingEngine';
import { WebhookDispatcherService } from '../services/WebhookDispatcherService';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

export type EmailDocumentKind =
  | 'invoice'
  | 'quote'
  | 'sales_order'
  | 'purchase_order'
  | 'credit_note'
  | 'delivery_challan'
  | 'payment_received'
  | 'payment_made'
  | 'recurring_invoice'
  | 'customer_statement'
  | 'vendor_statement';

const mapItems = (items: any[] = []) =>
  items.map((li: any) => ({
    name: li.item?.name || li.itemId?.name || li.itemDetails || li.description || 'Line Item',
    quantity: Number(li.quantity ?? 1),
    rate: Number(li.rate ?? 0),
    amount: Number(li.amount ?? 0),
  }));

const pickPartyEmail = (party: any, explicitTo?: string): string => {
  if (explicitTo && explicitTo.trim()) return explicitTo.trim();
  if (party?.email && String(party.email).includes('@')) return String(party.email).trim();
  const primaryContact = Array.isArray(party?.contactPersons)
    ? party.contactPersons.find((c: any) => c?.isPrimary && c?.email) || party.contactPersons.find((c: any) => c?.email)
    : null;
  return primaryContact?.email ? String(primaryContact.email).trim() : '';
};

/**
 * Unified, SMTP-safe document email dispatcher.
 * CRITICAL INVARIANT: Document status ('Sent' / 'Issued' / 'Open'), dispatchStatus,
 * remittance flags, GL ledger posting, and CRM webhooks ONLY advance when SMTP succeeds.
 * If SMTP fails, returns HTTP 502 with zero state mutation so records never mismatch reality.
 */
export const dispatchDocumentByEmail = async (kind: EmailDocumentKind, req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Organization context missing' });
    }
    const tenantFilter = buildTenantFilter(orgId);
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid document ID' });
    }

    const customTo = typeof req.body?.to === 'string' ? req.body.to : undefined;
    const customCc = typeof req.body?.cc === 'string' && req.body.cc.trim() ? req.body.cc.trim() : undefined;
    const customSubject = typeof req.body?.subject === 'string' ? req.body.subject : undefined;
    const customNote = typeof req.body?.message === 'string' ? req.body.message : typeof req.body?.note === 'string' ? req.body.note : undefined;

    let doc: any = null;
    let recipientEmail = '';
    let recipientName = '';
    let docTitle = '';
    let docNumber = '';
    let docDate: Date | string | undefined;
    let dueDate: Date | string | undefined;
    let statusLabel = '';
    let totalAmount: number | undefined;
    let balanceDue: number | undefined;
    let currency = 'INR';
    let items: Array<{ name: string; quantity?: number; rate?: number; amount?: number }> = [];
    let extraFields: Array<{ label: string; value: string }> = [];
    let moduleLink = '';

    if (kind === 'invoice') {
      doc = await Invoice.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
      if (!doc) return res.status(404).json({ success: false, message: 'Invoice not found' });
      const cust = doc.customer as any;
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
    } else if (kind === 'quote') {
      doc = await Quote.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
      if (!doc) return res.status(404).json({ success: false, message: 'Quote not found' });
      const cust = doc.customer as any;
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
    } else if (kind === 'sales_order') {
      doc = await SalesOrder.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
      if (!doc) return res.status(404).json({ success: false, message: 'Sales Order not found' });
      const cust = doc.customer as any;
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
    } else if (kind === 'purchase_order') {
      doc = await PurchaseOrder.findOne({ _id: id, ...tenantFilter }).populate('vendorId').populate('lineItems.itemId');
      if (!doc) return res.status(404).json({ success: false, message: 'Purchase Order not found' });
      const vend = doc.vendorId as any;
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
    } else if (kind === 'credit_note') {
      doc = await CreditNote.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
      if (!doc) return res.status(404).json({ success: false, message: 'Credit Note not found' });
      const cust = doc.customer as any;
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
    } else if (kind === 'delivery_challan') {
      doc = await DeliveryChallan.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
      if (!doc) return res.status(404).json({ success: false, message: 'Delivery Challan not found' });
      const cust = doc.customer as any;
      recipientEmail = pickPartyEmail(cust, customTo);
      recipientName = cust?.displayName || cust?.name || 'Valued Customer';
      docTitle = 'Delivery Challan';
      docNumber = doc.challanNumber;
      docDate = doc.challanDate;
      statusLabel = doc.status === 'Draft' ? 'Open' : doc.status;
      totalAmount = Number(doc.total || 0);
      items = mapItems(doc.items);
      if (doc.courierName) extraFields.push({ label: 'Courier', value: doc.courierName });
      if (doc.trackingNumber) extraFields.push({ label: 'Tracking #', value: doc.trackingNumber });
      moduleLink = `/books/sales/delivery-challans/${doc._id}`;
    } else if (kind === 'payment_received') {
      doc = await PaymentReceived.findOne({ _id: id, ...tenantFilter }).populate('customer');
      if (!doc) return res.status(404).json({ success: false, message: 'Payment Receipt not found' });
      const cust = doc.customer as any;
      recipientEmail = pickPartyEmail(cust, customTo);
      recipientName = cust?.displayName || cust?.name || 'Valued Customer';
      docTitle = 'Payment Receipt';
      docNumber = doc.paymentNumber;
      docDate = doc.paymentDate;
      statusLabel = doc.status || 'Received';
      totalAmount = Number(doc.amount || 0);
      extraFields.push({ label: 'Payment Mode', value: String(doc.paymentMode || 'Bank Transfer') });
      if (doc.referenceNumber) extraFields.push({ label: 'Reference #', value: String(doc.referenceNumber) });
      moduleLink = `/books/sales/payments-received/${doc._id}`;
    } else if (kind === 'payment_made') {
      doc = await PaymentMade.findOne({ _id: id, ...tenantFilter }).populate('vendorId');
      if (!doc) return res.status(404).json({ success: false, message: 'Payment Made not found' });
      const vend = doc.vendorId as any;
      recipientEmail = pickPartyEmail(vend, customTo);
      recipientName = vend?.displayName || vend?.companyName || vend?.name || 'Vendor Partner';
      docTitle = 'Remittance Advice';
      docNumber = doc.paymentNumber;
      docDate = doc.paymentDate;
      statusLabel = 'Paid / Remitted';
      totalAmount = Number(doc.amount || 0);
      extraFields.push({ label: 'Payment Mode', value: String(doc.paymentMode || 'Bank Transfer') });
      if (doc.referenceNumber) extraFields.push({ label: 'Reference #', value: String(doc.referenceNumber) });
      moduleLink = `/books/purchases/payments-made/${doc._id}`;
    } else if (kind === 'recurring_invoice') {
      doc = await RecurringInvoice.findOne({ _id: id, ...tenantFilter }).populate('customer').populate('items.item');
      if (!doc) return res.status(404).json({ success: false, message: 'Subscription / Recurring Invoice not found' });
      const cust = doc.customer as any;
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
    } else if (kind === 'customer_statement') {
      await customerAccess(req, 'statement');
      doc = await Customer.findOne({ _id: id, ...tenantFilter });
      if (!doc) return res.status(404).json({ success: false, message: 'Customer not found' });
      const statement = await getCustomerReceivableStatement(orgId, id, { startDate: req.body?.startDate, endDate: req.body?.endDate });
      recipientEmail = pickPartyEmail(doc, customTo);
      recipientName = doc.displayName || doc.name || 'Customer';
      docTitle = 'Customer Statement (Posted Receivable Ledger)';
      docNumber = `STMT-${String(doc._id).slice(-6).toUpperCase()}`;
      docDate = statement.period.endDate;
      currency = statement.currency;
      totalAmount = statement.closingBalance;
      balanceDue = statement.closingBalance;
      extraFields = [
        { label: 'Statement basis', value: statement.basis },
        { label: 'Opening receivable balance', value: String(statement.openingBalance) },
        { label: 'Total debits', value: String(statement.totalDebit) },
        { label: 'Total credits', value: String(statement.totalCredit) },
        { label: 'Transaction count', value: String(statement.transactions.length) }
      ];
      items = statement.transactions.map(line => ({ name: `${line.date} | ${line.type} | ${line.reference}`,
        quantity: 1, rate: line.debit - line.credit, amount: line.debit - line.credit }));
      moduleLink = `/books/sales/customers/${doc._id}`;
    } else if (kind === 'vendor_statement') {
      await vendorAccess(req, 'statement');
      doc = await Vendor.findOne({ _id: id, ...tenantFilter });
      if (!doc) return res.status(404).json({ success: false, message: 'Vendor not found' });
      const statement = await getVendorPayableStatement(orgId, id, { startDate: req.body?.startDate, endDate: req.body?.endDate });
      recipientEmail = pickPartyEmail(doc, customTo);
      recipientName = doc.displayName || doc.companyName || 'Vendor';
      docTitle = 'Vendor Statement (Posted Payable Ledger)';
      docNumber = `VSTMT-${String(doc._id).slice(-6).toUpperCase()}`;
      docDate = statement.period.endDate;
      currency = statement.currency;
      totalAmount = statement.closingBalance;
      balanceDue = statement.closingBalance;
      extraFields = [
        { label: 'Statement basis', value: statement.basis },
        { label: 'Opening payable balance', value: String(statement.openingBalance) },
        { label: 'Total debits', value: String(statement.totalDebit) },
        { label: 'Total credits', value: String(statement.totalCredit) },
        { label: 'Transaction count', value: String(statement.transactions.length) }
      ];
      items = statement.transactions.map(line => ({
        name: `${line.date} | ${line.type} | ${line.reference}`, quantity: 1,
        rate: line.credit - line.debit, amount: line.credit - line.debit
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
    const smtpResult = await emailService.sendDocumentEmail({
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
      NotificationService.notifyAdmins({
        orgId,
        type: 'email_failed',
        title: `Email Failed: ${docTitle} #${docNumber}`,
        message: `Could not email ${docTitle} #${docNumber} to ${recipientEmail}. Status remained unchanged (${doc.status || 'unchanged'}). Reason: ${smtpResult.error}`,
        module: kind,
        entityId: String(doc._id),
        entityNumber: docNumber,
        link: moduleLink,
      }).catch(() => {});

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
      if (wasDraft) doc.status = 'Sent';
      doc.dispatchStatus = 'Sent';
      doc.set('emailedAt', new Date(), { strict: false });
      doc.set('emailMessageId', smtpResult.messageId, { strict: false });
      await doc.save();

      if (wasDraft) {
        try {
          await PostingEngine.handleEvent('INVOICE_APPROVED', {
            invoiceId: doc._id.toString(),
            companyId: orgId,
            customerId: (doc.customer as any)?._id?.toString() || doc.customer?.toString(),
            subTotal: doc.subTotal || 0,
            taxTotal: doc.taxTotal || 0,
            grandTotal: doc.total || 0,
            invoiceDate: doc.invoiceDate,
            invoiceNumber: doc.invoiceNumber,
          });
        } catch (postErr) {
          console.error('[EmailDispatch] Invoice GL post error:', postErr);
        }
        WebhookDispatcherService.dispatchBillingEvent(
          orgId,
          'invoice.created',
          {
            crmClientId: doc.crmClientId,
            crmDealId: doc.crmDealId,
            customerId: (doc.customer as any)?._id?.toString() || doc.customer?.toString(),
            invoiceNumber: doc.invoiceNumber,
            number: doc.invoiceNumber,
            total: doc.total,
            currency: doc.currency || 'INR',
            status: doc.status,
          },
          { domain: 'billing', entityId: doc._id.toString() }
        ).catch(() => {});
      }
    } else if (kind === 'quote') {
      if (wasDraft) doc.status = 'Sent';
      doc.set('emailedAt', new Date(), { strict: false });
      doc.set('emailMessageId', smtpResult.messageId, { strict: false });
      await doc.save();
    } else if (kind === 'sales_order') {
      if (wasDraft) doc.status = 'Confirmed';
      doc.set('dispatchStatus', 'Sent', { strict: false });
      doc.set('emailedAt', new Date(), { strict: false });
      await doc.save();
    } else if (kind === 'purchase_order') {
      if (wasDraft) doc.status = 'Issued';
      doc.set('dispatchStatus', 'Sent', { strict: false });
      doc.set('emailedAt', new Date(), { strict: false });
      await doc.save();
    } else if (kind === 'credit_note') {
      if (wasDraft) doc.status = 'Open';
      doc.set('dispatchStatus', 'Sent', { strict: false });
      doc.set('emailedAt', new Date(), { strict: false });
      await doc.save();
    } else if (kind === 'delivery_challan') {
      if (wasDraft) doc.status = 'Open';
      doc.set('dispatchStatus', 'Sent', { strict: false });
      doc.set('emailedAt', new Date(), { strict: false });
      await doc.save();
    } else if (kind === 'payment_made') {
      doc.remittanceAdviceSent = true;
      doc.set('emailedAt', new Date(), { strict: false });
      await doc.save();
    } else if (kind === 'payment_received' || kind === 'recurring_invoice') {
      doc.set('emailedAt', new Date(), { strict: false });
      doc.set('emailMessageId', smtpResult.messageId, { strict: false });
      await doc.save();
    }

    NotificationService.notifyAdmins({
      orgId,
      type: 'email_sent',
      title: `${docTitle} #${docNumber} Emailed`,
      message: `${docTitle} #${docNumber} was sent to ${recipientEmail}.`,
      module: kind,
      entityId: String(doc._id),
      entityNumber: docNumber,
      link: moduleLink,
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      message: `${docTitle} #${docNumber} emailed to ${recipientEmail}`,
      messageId: smtpResult.messageId,
      data: doc,
    });
  } catch (err: any) {
    console.error('[DocumentEmailController] Error:', err?.message || err);
    return res.status(500).json({ success: false, message: err?.message || 'Error dispatching email' });
  }
};

export const createDocumentEmailHandler = (kind: EmailDocumentKind) => (req: Request, res: Response) =>
  dispatchDocumentByEmail(kind, req, res);
