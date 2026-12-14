import { CurrencyService } from './currencyService';
import mongoose from 'mongoose';
import Bill, { type IBill } from '../../inventory/models/Bill';
import Item from '../../inventory/models/Item';
import PurchaseOrder, { type IPurchaseOrder } from '../../inventory/models/PurchaseOrder';
import Vendor from '../../inventory/models/Vendor';
import { purchaseReceivesCollection, receiptError, type ReceiptLine } from '../../inventory/services/PurchaseReceivingService';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { postPurchaseMatch, purchaseAmountMinor, supportsReceiptAccounting } from './PurchaseMatchLedger';

export const activeBillStatuses = ['Open', 'Partially Paid', 'Paid', 'Pending Approval'];

interface MatchLine extends ReceiptLine {
  receiptId: string;
  grnNumber: string;
  available: number;
  remainingAmountMinor: number; remainingBaseAmountMinor: number;
}

type MatchedInvoiceInput = {
  sourceTaxInput?: any;
  vendorInvoiceNumber: string;
  billDate: string;
  taxTotal: number; taxWithheldType?: 'none' | 'TDS' | 'TCS'; taxWithheldAmount?: number;
  invoiceTotal: number;
  items: { receiptLineId: string; quantity: number; unitPrice: number }[];
};

async function readPO(orgId: string, poId: string, session?: mongoose.ClientSession) {
  if (!mongoose.isValidObjectId(poId)) throw receiptError('Invalid purchase order ID', 400);
  const scope = scopedIdFilter(poId, orgId);
  const po = session
    ? await PurchaseOrder.findOneAndUpdate(scope, { $inc: { billRevision: 1 } }, { session, returnDocument: 'after' })
    : await PurchaseOrder.findOne(scope);
  if (!po) throw receiptError('Purchase order not found', 404);
  return po as IPurchaseOrder;
}

function poReceiptScope(orgId: string, po: IPurchaseOrder) {
  return { $and: [
    buildTenantFilter(orgId),
    { $or: [
      { purchaseOrderId: { $in: [po._id, String(po._id)] } },
      { purchaseOrderId: null, poNumber: po.poNumber }
    ] }
  ], status: { $nin: ['Cancelled', 'Void'] } };
}

export async function requiresReceiptMatch(orgId: string, po: IPurchaseOrder, inventoryEnabled: boolean, session?: mongoose.ClientSession) {
  if (po.deliveryDestination === 'customer') return false;
  if (await purchaseReceivesCollection().findOne(poReceiptScope(orgId, po), { session, projection: { _id: 1 } })) {
    return true;
  }
  if (!inventoryEnabled) return false;
  const ids = po.lineItems.flatMap(line => line.itemId ? [line.itemId] : []);
  if (!ids.length) return false;
  const items = await Item.find({ $and: [buildTenantFilter(orgId), { _id: { $in: ids } }] })
    .select('type').session(session ?? null).lean();
  if (items.length !== new Set(ids.map(String)).size) {
    throw receiptError('Resolve unavailable purchase order items before creating the bill');
  }
  return items.some(item => item.type !== 'service');
}

export async function assertDirectBillAllowed(orgId: string, poId: string, inventoryEnabled: boolean, session?: mongoose.ClientSession) {
  const po = await readPO(orgId, poId, session);
  if (await requiresReceiptMatch(orgId, po, inventoryEnabled, session)) {
    throw receiptError('Stocked purchase orders must be billed through Match Vendor Bill in Books');
  }
  if (po.status === 'Draft' || po.status === 'Cancelled' || ['Pending', 'Rejected'].includes(String(po.approvalStatus))) {
    throw receiptError('Only issued purchase orders can be billed');
  }
  return po;
}

async function matchableLines(orgId: string, po: IPurchaseOrder, session?: mongoose.ClientSession): Promise<MatchLine[]> {
  if (!supportsReceiptAccounting(po, await CurrencyService.getBaseCurrency(orgId))) {
    throw receiptError('This PO requires manual reconciliation for currency, withholding, adjustments or blanket terms');
  }
  if (!['Issued', 'Partially Received', 'Received', 'Billed'].includes(po.status) ||
      ['Pending', 'Rejected'].includes(String(po.approvalStatus)) || po.deliveryDestination === 'customer') {
    throw receiptError('Only issued warehouse purchase orders can be matched');
  }

  const existing = await Bill.find({
    $and: [buildTenantFilter(orgId), {
      $or: [{ purchaseOrderId: po._id }, { purchaseOrderId: null, orderNumber: po.poNumber }],
      status: { $nin: ['Void'] }
    }]
  }).select('status approvalStatus matchedReceiptBill lineItems').session(session ?? null).lean();
  if (existing.some(bill => !bill.matchedReceiptBill)) {
    throw receiptError('Reconcile the existing PO-linked bill before matching receipts');
  }

  const used = new Map<string, { quantity: number; amount: number; source: number }>();
  for (const bill of existing.filter(bill => activeBillStatuses.includes(bill.status))) {
    for (const line of bill.lineItems) {
      if (!line.receiptLineId) continue;
      const current = used.get(line.receiptLineId) || { quantity: 0, amount: 0, source: 0 };
      used.set(line.receiptLineId, {
        quantity: current.quantity + line.quantity,
        amount: current.amount + (line.matchedAmountMinor ?? 0), source: current.source + (line.matchedSourceMinor ?? Math.round(line.amount * 100))
      });
    }
  }

  const receipts = await purchaseReceivesCollection().find(poReceiptScope(orgId, po), { session }).sort({ createdAt: 1 }).toArray();
  const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
  const poLines = new Map(po.lineItems.map(line => [String((line as any)._id), line]));
  return receipts.flatMap(receipt => {
    if (!receipt.accruedAt || !['QC Passed', 'QC Partial'].includes(receipt.qcStatus)) return [];
    return ((receipt.items || []) as ReceiptLine[]).flatMap(line => {
      const poLine = poLines.get(line.purchaseOrderLineId);
      if (!poLine || !line.lineId || !line.accepted || line.accruedAmountMinor === undefined) return [];
      if (String(poLine.itemId) !== line.itemId || Math.abs(poLine.rate - line.unitPrice) > 1e-8) {
        throw receiptError('PO and GRN line pricing or item changed. Reconcile before billing.');
      }
      if (po.currency !== baseCurrency && (line.costSourceMinor === undefined || line.costSourceCurrency !== po.currency)) throw receiptError('Reconcile the original receipt currency snapshot before matching');
      const claimed = used.get(line.lineId);
      const available = line.accepted - ((line.returnedFromStock || 0) - (line.returnedBilledFromStock || 0)) - (claimed?.quantity || 0);
      if (available <= 1e-9) return [];
      return [{
        ...line, receiptId: String(receipt._id), grnNumber: receipt.grnNumber,
        available, remainingBaseAmountMinor: line.accruedAmountMinor - (line.returnedAccrualMinor || 0) - (claimed?.amount || 0),
        remainingAmountMinor: (line.costSourceMinor ?? line.accruedAmountMinor) - (line.returnedSourceMinor ?? line.returnedAccrualMinor ?? 0) - (claimed?.source || 0)
      }];
    });
  });
}

export async function getPurchaseBillMatch(orgId: string, poId: string, inventoryEnabled: boolean) {
  const po = await readPO(orgId, poId);
  const mode = await requiresReceiptMatch(orgId, po, inventoryEnabled) ? 'receipt' : 'purchase-order';
  return {
    mode, poNumber: po.poNumber, currency: po.currency, vendorId: String(po.vendorId),
    lines: mode === 'receipt' ? await matchableLines(orgId, po) : []
  };
}

function dateForInvoice(value: string) {
  if (typeof value !== 'string') throw receiptError('Enter a valid vendor invoice date', 400);
  const date = new Date(value + 'T00:00:00.000Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '') || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw receiptError('Enter a valid vendor invoice date', 400);
  }
  if (date > new Date()) throw receiptError('Supplier invoice date cannot be in the future', 400);
  return date;
}

export async function postMatchedVendorBill(orgId: string, bill: IBill, session: mongoose.ClientSession) {
  const net = bill.lineItems.reduce((total, line) => total + (line.matchedAmountMinor || 0), 0);
  const sourceNet = bill.lineItems.reduce((total, line) => total + (line.matchedSourceMinor ?? Math.round(line.amount * 100)), 0);
  const baseCurrency = await CurrencyService.getBaseCurrency(orgId), rate = bill.exchangeRate || 1;
  if ((bill.baseCurrency && bill.baseCurrency !== baseCurrency) || !Number.isFinite(rate) || rate <= 0) throw receiptError('Reconcile the saved purchase exchange-rate snapshot');
  const tax = Math.round(purchaseAmountMinor(bill.taxTotal || 0) * rate);
  const withholding = Math.round(purchaseAmountMinor(bill.taxWithheldAmount || 0) * rate);
  const payable = Math.round(purchaseAmountMinor(bill.totalAmount) * rate);
  const sourceWithholding = purchaseAmountMinor(bill.taxWithheldAmount || 0);
  const expectedSource = sourceNet + purchaseAmountMinor(bill.taxTotal || 0) + (bill.taxWithheldType === 'TCS' ? sourceWithholding : bill.taxWithheldType === 'TDS' ? -sourceWithholding : 0);
  if (expectedSource !== purchaseAmountMinor(bill.totalAmount)) throw receiptError('Reconcile the supplier currency totals before posting');
  const lines: Parameters<typeof postPurchaseMatch>[1]['lines'] = [{ account: 'grni', debit: net }, { account: 'inputTax', debit: tax }, { account: 'payable', credit: payable, contactId: String(bill.vendorId) }];
  if (withholding && bill.taxWithheldType === 'TDS') lines.push({ account: 'withholding', credit: withholding });
  if (withholding && bill.taxWithheldType === 'TCS') lines.push({ account: 'collectedTax', debit: withholding });
  const difference = lines.reduce((sum, line) => sum + (line.debit || 0) - (line.credit || 0), 0);
  if (difference) lines.push({ account: 'purchaseFx', ...(difference > 0 ? { credit: difference } : { debit: -difference }) });
  bill.matchedPostingTotalMinor = lines.reduce((sum, line) => sum + (line.debit || 0), 0);
  bill.baseTotal = payable / 100;
  await postPurchaseMatch(orgId, { id: String(bill._id), number: bill.billNumber, type: 'Bill', date: new Date(), lines, taxSource: bill }, session);
}

export async function createMatchedVendorBill(orgId: string, poId: string, input: MatchedInvoiceInput, actor: string,
  approval: (details: { bill: IBill; vendorName: string; session: mongoose.ClientSession }) => Promise<boolean>) {
  const invoiceNumber = typeof input?.vendorInvoiceNumber === 'string' ? input.vendorInvoiceNumber.trim() : '';
  if (!invoiceNumber || invoiceNumber.length > 100) throw receiptError('Enter the supplier invoice number (up to 100 characters)', 400);
  if (!Array.isArray(input.items) || !input.items.length) throw receiptError('Select at least one accepted receipt line', 400);
  if (!Number.isFinite(input.taxTotal) || input.taxTotal < 0 || !Number.isFinite(input.invoiceTotal) || input.invoiceTotal <= 0) {
    throw receiptError('Enter valid invoice tax and total amounts', 400);
  }
  const invoiceDate = dateForInvoice(input.billDate);
  const invoiceKey = invoiceNumber.toUpperCase();
  const tax = purchaseAmountMinor(input.taxTotal);
  const invoiceTotal = purchaseAmountMinor(input.invoiceTotal);
  const withholdingType = input.taxWithheldType || 'none', withholding = purchaseAmountMinor(input.taxWithheldAmount || 0);
  if (!['none', 'TDS', 'TCS'].includes(withholdingType) || (withholdingType === 'none' && withholding)) throw receiptError('Select the actual supplier withholding type', 400);

  try {
    return await mongoose.connection.transaction(async session => {
      const po = await readPO(orgId, poId, session);
      const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
      const exchangeRate = po.currency === baseCurrency ? 1 : await CurrencyService.getExchangeRate(orgId, po.currency, invoiceDate);
      const vendor = await Vendor.findOne(scopedIdFilter(String(po.vendorId), orgId)).session(session);
      if (!vendor || vendor.isActive === false) throw receiptError('The purchase order vendor is unavailable');
      const legacyNumber = invoiceNumber.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&');
      const duplicate = await Bill.exists({
        $and: [buildTenantFilter(orgId), { vendorId: po.vendorId }, { $or: [
          { vendorInvoiceKey: invoiceKey },
          { matchedReceiptBill: { $ne: true }, billNumber: { $regex: '^' + legacyNumber + '$', $options: 'i' } }
        ] }]
      }).session(session);
      if (duplicate) throw receiptError('This supplier invoice number is already recorded for the vendor');

      const available = new Map((await matchableLines(orgId, po, session)).map(line => [line.lineId, line]));
      const seen = new Set<string>();
      const lineItems = input.items.map(entry => {
        const line = available.get(entry?.receiptLineId);
        if (!line || seen.has(line.lineId)) throw receiptError('Select each available receipt line only once', 400);
        seen.add(line.lineId);
        if (!Number.isFinite(entry.quantity) || entry.quantity <= 0 || entry.quantity > line.available + 1e-9) {
          throw receiptError('Invoice quantity exceeds the accepted, unbilled quantity for ' + line.name);
        }
        if (!Number.isFinite(entry.unitPrice) || Math.abs(entry.unitPrice - line.unitPrice) > 1e-8) {
          throw receiptError('Invoice unit price differs from the PO for ' + line.name);
        }
        const amount = Math.abs(entry.quantity - line.available) < 1e-9
          ? line.remainingAmountMinor
          : Math.min(line.remainingAmountMinor, Math.round(line.remainingAmountMinor * entry.quantity / line.available));
        const baseAmount = Math.abs(entry.quantity - line.available) < 1e-9 ? line.remainingBaseAmountMinor : Math.round(line.remainingBaseAmountMinor * entry.quantity / line.available);
        if (amount < 0 || baseAmount < 0 || !Number.isSafeInteger(amount) || !Number.isSafeInteger(baseAmount)) throw receiptError('Reconcile remaining receipt cost amounts');
        return {
          itemId: line.itemId, purchaseReceiptId: line.receiptId, receiptLineId: line.lineId,
          purchaseOrderLineId: line.purchaseOrderLineId, grnNumber: line.grnNumber,
          poQuantity: line.ordered, grnQuantity: line.accepted, account: 'Goods Received Not Invoiced',
          quantity: entry.quantity, rate: line.unitPrice, amount: amount / 100, matchedSourceMinor: amount, matchedAmountMinor: baseAmount
        };
      });
      const net = lineItems.reduce((total, line) => total + line.matchedSourceMinor, 0);
      if (net + tax + (withholdingType === 'TDS' ? -withholding : withholdingType === 'TCS' ? withholding : 0) !== invoiceTotal) throw receiptError('The supplier invoice total must equal the matched net amount plus the entered tax');

      const id = new mongoose.Types.ObjectId();
      const bill: IBill = new Bill({
        sourceTaxInput: input.sourceTaxInput,
        _id: id, orgId, companyId: orgId, vendorId: po.vendorId, purchaseOrderId: po._id, orderNumber: po.poNumber,
        billNumber: 'BILL-' + id.toString().slice(-12).toUpperCase(), vendorInvoiceNumber: invoiceNumber, vendorInvoiceKey: invoiceKey,
        matchedReceiptBill: true, billDate: invoiceDate, dueDate: new Date(+invoiceDate + 30 * 86_400_000),
        subTotal: net / 100, taxTotal: tax / 100, totalAmount: invoiceTotal / 100, balanceDue: invoiceTotal / 100,
        currency: po.currency, baseCurrency, exchangeRate, taxWithheldType: withholdingType, taxWithheldAmount: withholding / 100, lineItems, createdBy: actor, status: 'Open', approvalStatus: 'Approved'
      });
      const pending = await approval({ bill, vendorName: vendor.displayName, session });
      if (pending) {
        bill.status = 'Pending Approval';
        bill.approvalStatus = 'Pending';
      } else {
        await postMatchedVendorBill(orgId, bill, session);
      }
      return bill.save({ session });
    });
  } catch (error: any) {
    if (error.code === 11000 && error.keyPattern?.vendorInvoiceKey) {
      throw receiptError('This supplier invoice number is already recorded for the vendor');
    }
    throw error;
  }
}
