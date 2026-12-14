import InventoryCostCorrection from '../../inventory/models/InventoryCostCorrection';
import LandedCost from '../../inventory/models/LandedCost';
import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import LedgerEntry from '../../books/models/LedgerEntry';
import { LedgerService } from '../../books/services/ledgerService';
import { validateTransactionLock } from '../../books/services/transactionLockService';
import Shipment from '../../inventory/models/Shipment';
import SalesReturn, { type ISalesReturnItem } from '../../inventory/models/SalesReturn';
import Item from '../../inventory/models/Item';
import Customer from '../models/Customer';
import Invoice, { type IInvoice, type IInvoiceItem } from '../models/Invoice';
import SalesOrder from '../models/SalesOrder';
import { CurrencyService } from '../../books/services/currencyService';

export function shipmentBillingError(message: string, statusCode = 409) {
  return Object.assign(new Error(message), { statusCode });
}

const dispatchedStates = ['Shipped', 'Delivered'];
const settledReturnStates = ['Received & Restocked', 'Received & Held', 'Credit Note Issued'];
type QuantityLine = { item?: unknown; quantity: number };

function quantities(lines: QuantityLine[]) {
  const result = new Map<string, number>();
  for (const line of lines) {
    if (!line.item) continue;
    const key = String(line.item);
    const units = Math.round(line.quantity * 1_000_000);
    if (!Number.isSafeInteger(units) || units <= 0 || Math.abs(units / 1_000_000 - line.quantity) > 1e-10) {
      throw shipmentBillingError('Reconcile the recorded item quantities before invoicing this shipment.');
    }
    result.set(key, (result.get(key) || 0) + units);
  }
  return result;
}

export async function lockSalesOrderBilling(orgId: string, orderId: string, session: ClientSession) {
  return SalesOrder.findOneAndUpdate(scopedIdFilter(orderId, orgId), { $inc: { shipmentBillingRevision: 1 } },
    { session, returnDocument: 'after', timestamps: false });
}

export async function requiresShipmentBilling(orgId: string, orderId: string, session?: ClientSession) {
  return Boolean(await Shipment.exists({ ...buildTenantFilter(orgId), salesOrderId: orderId,
    status: { $ne: 'Cancelled' } }).session(session ?? null));
}

export async function getShipmentInvoicePreview(orgId: string, id: string, session?: ClientSession, excludedInvoiceId?: string) {
  if (!mongoose.isValidObjectId(id)) throw shipmentBillingError('Shipment not found.', 404);
  const shipment = await Shipment.findOne(scopedIdFilter(id, orgId)).session(session ?? null);
  if (!shipment) throw shipmentBillingError('Shipment not found.', 404);
  if (!shipment.salesOrderId || !dispatchedStates.includes(shipment.status)) {
    throw shipmentBillingError('Only a dispatched shipment linked to a sales order can be invoiced.');
  }
  const order = await SalesOrder.findOne(scopedIdFilter(String(shipment.salesOrderId), orgId)).session(session ?? null);
  if (!order || ['Draft', 'Cancelled'].includes(order.status) || order.approvalStatus === 'Pending' ||
      order.approvalStatus === 'Rejected' || (shipment.customerId && String(shipment.customerId) !== String(order.customer))) {
    throw shipmentBillingError('Reconcile the shipment with an approved sales order and its customer.');
  }
  const scope = buildTenantFilter(orgId);
  const orderId = String(order._id);
  const invoices = await Invoice.find({ ...scope,
    ...(excludedInvoiceId ? { _id: { $ne: excludedInvoiceId } } : {}),
    $and: [{ $or: [{ salesOrderId: order._id }, { shipmentId: shipment._id },
      { referenceNumber: order.salesOrderNumber, customer: order.customer }, { orderNumber: order.salesOrderNumber, customer: order.customer }] }],
    status: { $ne: 'Void' }, invoiceType: { $nin: ['Proforma', 'Retainer'] }
  }).select('shipmentId customer items invoiceNumber status approvalStatus postingStatus discount taxTotal').session(session ?? null);
  const existing = invoices.find(invoice => String(invoice.shipmentId) === id);
  if (existing) return { order, existing, items: [], subTotal: 0, discount: 0, taxTotal: 0, total: 0 };

  const dispatched = await Shipment.find({ ...scope, salesOrderId: order._id,
    status: { $in: dispatchedStates } }).select('items').session(session ?? null);
  const returned = await SalesReturn.find({ ...scope,
    $and: [{ $or: [{ salesOrderId: { $in: [orderId, order._id] } },
      { salesOrderId: { $in: [null, ''] }, salesOrderNumber: order.salesOrderNumber }] }],
    status: { $in: settledReturnStates }
  }).select('items item itemSku returnQty').session(session ?? null);
  const orderQuantities = quantities(order.items);
  const shipmentQuantities = quantities(shipment.items);
  const dispatchedQuantities = quantities(dispatched.flatMap(record => [...record.items]));
  const returnedLines = returned.flatMap(record => record.items?.length ? [...record.items] as ISalesReturnItem[] : [{
    itemId: record.get('item'), name: record.get('item'), quantity: Number(record.get('returnQty')), serialNumbers: []
  }]);
  const unresolvedReturn = returnedLines.some(line => !orderQuantities.has(String(line.itemId)));
  const orderItems = unresolvedReturn ? await Item.find({ ...scope, _id: { $in: [...orderQuantities.keys()] } })
    .select('name sku').session(session ?? null).lean() : [];
  const resolvedReturns = returnedLines.map(line => {
    if (orderQuantities.has(String(line.itemId))) return line;
    const matches = orderItems.filter(item => line.sku ? item.sku === line.sku : item.name === line.name);
    if (matches.length !== 1 || mongoose.isValidObjectId(line.itemId)) {
      throw shipmentBillingError('Match received return lines to their original order items before invoicing.');
    }
    return { ...line, itemId: matches[0]._id };
  });
  const returnedQuantities = quantities(resolvedReturns.map(line => ({ item: line.itemId, quantity: line.quantity })));
  const invoicedLines = invoices.flatMap(invoice => [...invoice.items]);
  const invoicedQuantities = quantities(invoicedLines);
  const lineFinancials = order.items.every(line => line.discountAmount !== undefined && line.taxAmount !== undefined);
  if (lineFinancials && (Math.round(order.items.reduce((sum, line) => sum + line.amount, 0) * 100) !== Math.round(order.subTotal * 100) ||
      Math.round(order.items.reduce((sum, line) => sum + (line.discountAmount || 0), 0) * 100) !== Math.round((order.discount || 0) * 100) ||
      Math.round(order.items.reduce((sum, line) => sum + (line.taxAmount || 0), 0) * 100) !== Math.round((order.taxTotal || 0) * 100))) {
    throw shipmentBillingError('Reconcile the order line taxes and discounts with the document totals.');
  }
  const amountBilled = new Map<string, number>();
  const discountBilled = new Map<string, number>();
  const taxBilled = new Map<string, number>();
  for (const line of invoicedLines) {
    if (!line.item) continue;
    const key = String(line.item);
    amountBilled.set(key, (amountBilled.get(key) || 0) + Math.round(line.amount * 100));
    discountBilled.set(key, (discountBilled.get(key) || 0) + Math.round((line.discountAmount || 0) * 100));
    taxBilled.set(key, (taxBilled.get(key) || 0) + Math.round((line.taxAmount || 0) * 100));
  }
  if (lineFinancials && invoices.some(invoice =>
    Math.round((invoice.discount || 0) * 100) !== invoice.items.reduce((sum, line) => sum + Math.round((line.discountAmount || 0) * 100), 0) ||
    Math.round((invoice.taxTotal || 0) * 100) !== invoice.items.reduce((sum, line) => sum + Math.round((line.taxAmount || 0) * 100), 0))) {
    throw shipmentBillingError('Reconcile prior invoice line taxes and discounts before issuing more quantities.');
  }
  const items: IInvoiceItem[] = [];
  for (const [item, shipped] of shipmentQuantities) {
    const lines = order.items.filter(line => String(line.item) === item);
    if (lines.length !== 1) throw shipmentBillingError('Match each shipped item to a single priced sales order line before invoicing.');
    const [line] = lines;
    const ordered = orderQuantities.get(item) || 0;
    const billed = invoicedQuantities.get(item) || 0;
    const returnedCount = returnedQuantities.get(item) || 0;
    const accepted = Math.min(ordered, Math.max(0, (dispatchedQuantities.get(item) || 0) - returnedCount));
    const serialReturns = new Set(resolvedReturns.filter(entry => String(entry.itemId) === item)
      .flatMap(entry => (entry.serialNumbers || []).map(serial => serial.trim().toUpperCase())));
    const returnedOnShipment = shipment.items.filter((entry: { item: unknown }) => String(entry.item) === item)
      .flatMap((entry: { serialNumbers?: string[] }) => entry.serialNumbers || [])
      .filter((serial: string) => serialReturns.has(serial.trim().toUpperCase())).length * 1_000_000;
    const units = Math.min(shipped - returnedOnShipment, accepted - billed);
    if (units <= 0) continue;
    if (!Number.isFinite(line.rate) || line.rate < 0 || !Number.isFinite(line.amount) || line.amount < 0) {
      throw shipmentBillingError('Reconcile the sales order line amount before invoicing.');
    }
    const amountAlreadyBilled = amountBilled.get(item) ?? 0;
    const allocatedNow = Math.round(line.amount * 100 * (billed + units) / ordered);
    if (!Number.isSafeInteger(amountAlreadyBilled) || amountAlreadyBilled < 0 || allocatedNow < amountAlreadyBilled) {
      throw shipmentBillingError('Reconcile prior invoices against the sales order line amount before issuing more quantity.');
    }
    const discountAmount = lineFinancials ? (Math.round((line.discountAmount || 0) * 100 * (billed + units) / ordered) -
      (discountBilled.get(item) || 0)) / 100 : undefined;
    const taxAmount = lineFinancials ? (Math.round((line.taxAmount || 0) * 100 * (billed + units) / ordered) -
      (taxBilled.get(item) || 0)) / 100 : undefined;
    if ((discountAmount !== undefined && discountAmount < 0) || (taxAmount !== undefined && taxAmount < 0)) {
      throw shipmentBillingError('Reconcile prior invoice line taxes and discounts before issuing more quantities.');
    }
    items.push({ item: line.item, description: line.description, quantity: units / 1_000_000,
      rate: line.rate, amount: (allocatedNow - amountAlreadyBilled) / 100, taxRate: line.taxRate, discountAmount, taxAmount });
  }

  const subTotal = Math.round(items.reduce((sum, line) => sum + line.amount, 0) * 100);
  const discountCents = Math.round((order.discount || 0) * 100);
  const taxCents = Math.round((order.taxTotal || 0) * 100);
  const orderSubtotal = Math.round(order.subTotal * 100);
  if (items.length && (order.adjustment || order.taxWithheldAmount || discountCents < 0 || taxCents < 0 ||
      ![discountCents, taxCents, orderSubtotal].every(Number.isSafeInteger) ||
      Math.round(order.total * 100) !== orderSubtotal - discountCents + taxCents)) {
    throw shipmentBillingError('Reconcile the sales order totals, adjustments and tax withholding before invoicing.');
  }
  if (!lineFinancials && items.length && (discountCents || taxCents) && subTotal !== orderSubtotal && order.items.length !== 1) {
    throw shipmentBillingError('Partial invoicing of this order requires per-line tax and discount amounts.');
  }
  const singleItem = order.items.length === 1 && order.items[0].item;
  const finalShare = singleItem ? ((invoicedQuantities.get(String(singleItem)) || 0) +
    Math.round((items[0]?.quantity || 0) * 1_000_000)) / (orderQuantities.get(String(singleItem)) || 1) : 1;
  const allocate = (value: number, field: 'discount' | 'taxTotal') => items.length
    ? Math.round(value * finalShare) - invoices.reduce((sum, invoice) => sum + Math.round((invoice[field] || 0) * 100), 0) : 0;
  const discount = lineFinancials ? items.reduce((sum, line) => sum + Math.round((line.discountAmount || 0) * 100), 0) : allocate(discountCents, 'discount');
  const taxTotal = lineFinancials ? items.reduce((sum, line) => sum + Math.round((line.taxAmount || 0) * 100), 0) : allocate(taxCents, 'taxTotal');
  const total = subTotal - discount + taxTotal;
  if (![discount, taxTotal, total].every(value => Number.isSafeInteger(value) && value >= 0)) {
    throw shipmentBillingError('Reconcile the allocated order totals before invoicing.');
  }
  return { order, existing, items, subTotal: subTotal / 100, discount: discount / 100, taxTotal: taxTotal / 100, total: total / 100 };
}

async function ledgerAccount(orgId: string, accountName: string, accountType: string, session: ClientSession) {
  const scope = { $or: [{ orgId }, { companyId: orgId }] };
  const existing = await ChartOfAccount.findOne({ ...scope, accountName }).session(session) ||
    await ChartOfAccount.findOne({ ...scope, accountType, isSystemAccount: true, status: 'Active' }).session(session);
  const accountId = new mongoose.Types.ObjectId(createHash('sha256').update(`${orgId}:shipment-invoice:${accountName}`).digest('hex').slice(0, 24));
  const account = existing || await ChartOfAccount.findOneAndUpdate({ _id: accountId, orgId },
    { $setOnInsert: { orgId, accountName, accountType, status: 'Active', isSystemAccount: true } },
    { session, upsert: true, returnDocument: 'after', timestamps: false });
  if (!account || account.status !== 'Active' || account.accountType !== accountType) {
    throw shipmentBillingError(`Configure an active ${accountName} account before invoicing.`);
  }
  return String(account._id);
}

export function shipmentInvoiceVersion(invoice: {
  customer: unknown; items: IInvoiceItem[]; subTotal: number; discount?: number; taxTotal?: number; total: number;
}) {
  return createHash('sha256').update(JSON.stringify({ customer: String(invoice.customer),
    items: invoice.items.map(line => ({ item: String(line.item), description: line.description || '',
      quantity: line.quantity, rate: line.rate, amount: line.amount, taxRate: line.taxRate ?? null,
      taxAmount: line.taxAmount ?? null, discountAmount: line.discountAmount ?? null })).sort((left, right) => left.item.localeCompare(right.item)),
    subTotal: invoice.subTotal, discount: invoice.discount || 0, taxTotal: invoice.taxTotal || 0, total: invoice.total })).digest('hex');
}

export async function postShipmentInvoice(orgId: string, invoice: IInvoice, session: ClientSession) {
  if (!invoice.shipmentId || !invoice.salesOrderId || !['Pending Approval', 'Open'].includes(invoice.status) || invoice.postingStatus !== 'Draft') {
    throw shipmentBillingError('This shipment invoice is unavailable for posting.');
  }
  if (invoice.status === 'Pending Approval') {
    const preview = await getShipmentInvoicePreview(orgId, String(invoice.shipmentId), session, String(invoice._id));
    if (preview.existing || shipmentInvoiceVersion(invoice) !== shipmentInvoiceVersion({ ...preview, customer: preview.order.customer })) {
      throw shipmentBillingError('Shipment quantities or order values changed. Reject this request and review a new invoice preview.');
    }
  }
  if (!await Customer.exists({ ...scopedIdFilter(String(invoice.customer), orgId), isActive: { $ne: false } }).session(session)) {
    throw shipmentBillingError('Select an active customer in this workspace.');
  }
  const date = new Date();
  await validateTransactionLock(orgId, 'Sales', invoice.invoiceDate);
  await validateTransactionLock(orgId, 'Sales', date);
  const cost = await recognizeShipmentCost(orgId, String(invoice._id), String(invoice.shipmentId), invoice.items, session);
  if (invoice.subTotal || invoice.discount || invoice.taxTotal || cost.valueMinor) {
    const receivable = await ledgerAccount(orgId, 'Accounts Receivable', 'Accounts Receivable', session);
    const sales = await ledgerAccount(orgId, 'Sales Revenue', 'Income', session);
    const lines = [
      { accountId: receivable, debit: invoice.total, contactId: String(invoice.customer) },
      { accountId: sales, debit: 0, credit: invoice.subTotal }
    ];
    if (invoice.discount) lines.push({ accountId: sales, debit: invoice.discount, credit: 0 });
    if (cost.valueMinor) {
      lines.push({ accountId: await ledgerAccount(orgId, 'Cost of Goods Sold', 'Cost of Goods Sold', session), debit: cost.valueMinor / 100, credit: 0 });
      lines.push({ accountId: await ledgerAccount(orgId, 'Inventory Asset', 'Stock Asset', session), debit: 0, credit: cost.valueMinor / 100 });
    }
    if (invoice.taxTotal) lines.push({ accountId: await ledgerAccount(orgId, 'Output GST / Tax Payable', 'Other Current Liability', session),
      debit: 0, credit: invoice.taxTotal });
    await LedgerService.postTransaction(orgId, String(invoice._id), 'Invoice', invoice.invoiceDate, lines, { session, taxSource: invoice });
  }
  invoice.status = 'Open';
  invoice.approvalStatus = 'Approved';
  invoice.postingStatus = 'Posted';
  invoice.dispatchStatus = 'Not Sent';
  return invoice.save({ session });
}

type ShipmentApprovalDecision = { requiresApproval: boolean; creatorRoleId?: string; requestedByName?: string };

export async function issueShipmentInvoice(orgId: string, id: string, actorId: string,
  validate: (preview: Awaited<ReturnType<typeof getShipmentInvoicePreview>>) => Promise<void | ShipmentApprovalDecision>, sourceTaxInput?: any) {
  if (!mongoose.isValidObjectId(id)) throw shipmentBillingError('Shipment not found.', 404);
  return mongoose.connection.transaction(async session => {
    const shipment = await Shipment.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!shipment) throw shipmentBillingError('Shipment not found.', 404);
    if (!shipment.salesOrderId || !await lockSalesOrderBilling(orgId, String(shipment.salesOrderId), session)) {
      throw shipmentBillingError('Link the shipment to a sales order before invoicing.');
    }
    const preview = await getShipmentInvoicePreview(orgId, id, session);
    if (preview.existing) return { invoice: preview.existing, created: false };
    if (!preview.items.length) throw shipmentBillingError('There are no uninvoiced dispatch quantities on this shipment.');
    const { order, items, subTotal, discount, taxTotal, total } = preview;
    const decision = await validate(preview);
    if (!await Customer.exists({ ...scopedIdFilter(String(order.customer), orgId), isActive: { $ne: false } }).session(session)) {
      throw shipmentBillingError('Select an active customer in this workspace.');
    }
    const date = new Date();
    await validateTransactionLock(orgId, 'Sales', date);
    const invoiceId = new mongoose.Types.ObjectId();
    const invoice = await new Invoice({
      sourceTaxInput, currency: await CurrencyService.getBaseCurrency(orgId), exchangeRate: 1,
      _id: invoiceId, orgId, companyId: orgId, source: 'billing', shipmentId: shipment._id,
      salesOrderId: order._id, referenceNumber: order.salesOrderNumber, customer: order.customer,
      invoiceNumber: 'INV-SHP-' + String(invoiceId).slice(-12).toUpperCase(), invoiceDate: date,
      paymentTerms: order.paymentTerms, items, subTotal, discount, discountValue: discount, discountType: 'amount',
      taxTotal, total, balanceDue: total, notes: order.notes, terms: order.terms,
      status: decision?.requiresApproval ? 'Pending Approval' : 'Open',
      approvalStatus: decision?.requiresApproval ? 'Pending' : 'Approved', postingStatus: 'Draft', createdBy: actorId
    }).save({ session });
    if (decision?.requiresApproval) {
      const { ApprovalWorkflowService } = await import('../../../core/services/ApprovalWorkflowService');
      await ApprovalWorkflowService.submitForApproval({ orgId, module: 'invoices', documentId: String(invoiceId),
        documentNumber: invoice.invoiceNumber, amount: total, requestedBy: actorId,
        requestedByName: decision.requestedByName, creatorRoleId: decision.creatorRoleId }, session);
    } else await postShipmentInvoice(orgId, invoice, session);
    return { invoice, created: true };
  });
}

export async function voidShipmentInvoice(orgId: string, id: string) {
  return mongoose.connection.transaction(async session => {
    const invoice = await Invoice.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!invoice?.shipmentId || !invoice.salesOrderId) throw shipmentBillingError('Shipment invoice not found.', 404);
    if (invoice.status === 'Void') return invoice;
    if (invoice.status === 'Pending Approval') throw shipmentBillingError('Reject the pending approval before creating a revised shipment invoice.');
    await lockSalesOrderBilling(orgId, String(invoice.salesOrderId), session);
    if (invoice.balanceDue !== invoice.total || ['Paid', 'PartiallyPaid'].includes(invoice.status)) {
      throw shipmentBillingError('Reverse payments and credits before voiding the shipment invoice.');
    }
    const original = await LedgerEntry.findOne({ orgId, transactionId: id }).session(session);
    const recognizedCost = await InventoryCostRecognition.findOne({ orgId, invoiceId: id }).session(session);
    if (recognizedCost?.returns.some(row => row.active)) throw shipmentBillingError('Reverse linked return cost accounting before voiding the source invoice.');
    const linkedLandedIds = recognizedCost?.costAdjustments.filter(entry => entry.active && mongoose.isValidObjectId(entry.landedCostId)).map(entry => entry.landedCostId) || [];
    const linkedLanded = await LandedCost.find({ orgId, _id: { $in: linkedLandedIds }, status: 'Applied' }).session(session);
    for (const cost of linkedLanded) {
      const amendments = await InventoryCostCorrection.find({ orgId, reversesLandedCostId: cost._id, status: 'Applied' }).session(session);
      if (Math.round(cost.totalCharges * 100) + amendments.reduce((sum, row) => sum + row.amountMinor, 0) !== 0) throw shipmentBillingError('Reverse or fully amend later landed-cost allocations before voiding this invoice cost recognition.');
    }
    const date = new Date();
    await validateTransactionLock(orgId, 'Sales', date);
    if (!original && (invoice.subTotal || invoice.discount || invoice.taxTotal)) {
      throw shipmentBillingError('Reconcile the shipment invoice journal before voiding.');
    }
    if (original) {
      const lines = original.lines.map(line => ({ accountId: String(line.accountId), debit: line.credit, credit: line.debit,
        contactId: line.contactId ? String(line.contactId) : undefined }));
      const correction = recognizedCost?.costAdjustments.filter(row => row.active).reduce((sum, row) => sum + (row.valueMinor || 0), 0) || 0;
      if (correction) {
        lines.push({ accountId: await ledgerAccount(orgId, 'Inventory Asset', 'Stock Asset', session), debit: correction > 0 ? correction / 100 : 0, credit: correction < 0 ? -correction / 100 : 0, contactId: undefined });
        lines.push({ accountId: await ledgerAccount(orgId, 'Cost of Goods Sold', 'Cost of Goods Sold', session), debit: correction < 0 ? -correction / 100 : 0, credit: correction > 0 ? correction / 100 : 0, contactId: undefined });
      }
      await LedgerService.postTransaction(orgId, id + '_VOID', 'Invoice', date, lines, { session, reversalOfId: original._id });
    }
    invoice.status = 'Void';
    await InventoryCostRecognition.updateOne({ orgId, invoiceId: id, status: 'Posted' }, { $set: { status: 'Reversed' } }, { session });
    invoice.postingStatus = 'Reversed';
    invoice.balanceDue = 0;
    return invoice.save({ session });
  });
}
import { recognizeShipmentCost } from '../../inventory/services/ShipmentCostRecognition';
import InventoryCostRecognition from '../../inventory/models/InventoryCostRecognition';
