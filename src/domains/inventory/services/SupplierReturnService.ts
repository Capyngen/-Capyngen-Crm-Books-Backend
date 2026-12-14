import mongoose, { type ClientSession } from 'mongoose';
import { postPurchaseMatch, purchaseAmountMinor } from '../../books/services/PurchaseMatchLedger';
import Vendor from '../models/Vendor';
import StockLedger from '../models/StockLedger';
import { readSerialNumbers, releaseRejectedSerials, selectReceiptSerials, serialKey } from './InboundSerialService';
import SupplierReturn, { type ISupplierReturn, type SupplierReturnLine } from '../models/SupplierReturn';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { purchaseReceiptFilter, purchaseReceivesCollection, receiptError } from './PurchaseReceivingService';
import { recordRejectedReceiptCustody, rejectedCustodyLocation, type WarehouseActor } from './RejectedReceiptCustody';
import { deductReturnedStock, getStoredReturnSources, type StoredReturnReceipt } from './AcceptedSupplierReturnStock';
import { applyUnbilledReturn, getSupplierReturnBilling, postSupplierReturnAccrual } from '../../books/services/SupplierReturnAccounting';

import { getBilledReturnOptions, recordBilledReturn } from '../../books/services/BilledSupplierReturnAccounting';

const returnableQC = ['QC Partial', 'QC Rejected'];

interface SupplierReturnReceipt extends StoredReturnReceipt {
  vendorId?: mongoose.Types.ObjectId | string;
  vendor?: mongoose.Types.ObjectId | string;
  vendorName?: string;
  grnNumber?: string;
  stagingDock?: string;
  inspectedAt?: Date;
  inspectedBy?: string;
  rejectedCustodyRecordedAt?: Date;
}

function rejectedLines(receipt: SupplierReturnReceipt) {
  if (!returnableQC.includes(receipt.qcStatus || '') || ['Cancelled', 'Void'].includes(receipt.status || '')) return [];
  const items = Array.isArray(receipt.items) ? receipt.items : [];
  return items.filter(line =>
    line?.lineId && line.purchaseOrderLineId && line.itemId && Number.isFinite(line.rejected) && line.rejected > 0
  );
}

async function readReceipt(orgId: string, id: string, session?: ClientSession) {
  const collection = purchaseReceivesCollection();
  const filter = purchaseReceiptFilter(orgId, id);
  const receipt = session
    ? await collection.findOneAndUpdate(filter, { $inc: { supplierReturnRevision: 1 } }, { session, returnDocument: 'after' })
    : await collection.findOne(filter);
  if (!receipt) throw receiptError('Goods receipt not found', 404);
  return receipt as SupplierReturnReceipt;
}

function quantities(receipt: SupplierReturnReceipt, returns: ISupplierReturn[]) {
  const totals = new Map<string, { reserved: number; dispatched: number; serials: Set<string> }>();
  for (const supplierReturn of returns) {
    if (supplierReturn.status === 'Cancelled' || supplierReturn.source === 'Accepted Stock') continue;
    for (const line of supplierReturn.items) {
      const current = totals.get(line.receiptLineId) || { reserved: 0, dispatched: 0, serials: new Set<string>() };
      if (supplierReturn.status === 'Ready to Dispatch') current.reserved += line.quantity;
      else current.dispatched += line.quantity;
      for (const serial of line.serialNumbers || []) current.serials.add(serialKey(serial));
      totals.set(line.receiptLineId, current);
    }
  }
  return rejectedLines(receipt).map(line => {
    const { reserved, dispatched, serials } = totals.get(line.lineId) || { reserved: 0, dispatched: 0 };
    return {
      ...line, reserved, dispatched, available: Math.max(0, Number((line.rejected - reserved - dispatched).toFixed(9))),
      ...(line.rejectedSerialNumbers?.length ? {
        availableSerialNumbers: line.rejectedSerialNumbers.filter(serial => !serials?.has(serialKey(serial)))
      } : {})
    };
  });
}

export async function getSupplierReturns(orgId: string, receiptId: string, billId?: string) {
  const receipt = await readReceipt(orgId, receiptId);
  const returns = await SupplierReturn.find({ orgId, purchaseReceiveId: String(receipt._id) }).sort({ createdAt: -1 }).lean();
  if (billId && !mongoose.isValidObjectId(billId)) throw receiptError('Invalid purchase bill', 400);
  const acceptedLines = await getStoredReturnSources(orgId, receipt, returns, undefined, billId);
  const billOptions = mongoose.isValidObjectId(receipt.purchaseOrderId)
    ? await getBilledReturnOptions(orgId, String(receipt.purchaseOrderId), String(receipt._id)) : [];
  return { returns, lines: quantities(receipt, returns), acceptedLines, billOptions };
}

function requiredText(value: unknown, label: string, maximum: number) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > maximum) throw receiptError(label + ' must contain 1 to ' + maximum + ' characters', 400);
  return text;
}

export async function createSupplierReturn(orgId: string, receiptId: string, input: {
  requestId: string;
  reason: string;
  supplierReference?: string;
  source?: ISupplierReturn['source'];
  resolution?: ISupplierReturn['resolution'];
  billId?: string;
  items: { receiptLineId: string; putawayId?: string; quantity: number; serialNumbers?: string[] }[];
}, actor: WarehouseActor) {
  if (!input || typeof input.requestId !== 'string' || !/^[\w-]{1,120}$/.test(input.requestId) ||
      !Array.isArray(input.items) || input.items.length < 1 || input.items.length > 200) {
    throw receiptError('Enter return lines and a valid request ID', 400);
  }
  const source = input.source === undefined ? 'QC Rejected' : input.source;
  if (!['QC Rejected', 'Accepted Stock'].includes(source)) throw receiptError('Select a valid return source', 400);
  const accepted = source === 'Accepted Stock';
  const billId = input.billId;
  if (billId !== undefined && (!accepted || typeof billId !== 'string' || !mongoose.isValidObjectId(billId))) {
    throw receiptError('Select a valid matched bill for the accepted stock', 400);
  }
  const resolution = input.resolution === undefined ? 'Credit' : input.resolution;
  if (!['Credit', 'Replacement'].includes(resolution)) {
    throw receiptError('Select a valid supplier resolution', 400);
  }
  const reason = requiredText(input.reason, 'Return reason', 500);
  const supplierReference = typeof input.supplierReference === 'string' ? input.supplierReference.trim() : '';
  if (supplierReference.length > 120) throw receiptError('Supplier reference is too long', 400);

  const requested = new Map<string, { receiptLineId: string; quantity: number; serialNumbers?: string[] }>();
  for (const line of input.items) {
    const key = accepted ? line?.putawayId : line?.receiptLineId;
    if (!line || typeof line.receiptLineId !== 'string' || !Number.isFinite(line.quantity) ||
        line.quantity < 0.000000001 || Number(line.quantity.toFixed(9)) !== line.quantity || typeof key !== 'string' || (accepted && !mongoose.isValidObjectId(key)) || requested.has(key)) {
      throw receiptError('Enter a positive quantity once per receipt line', 400);
    }
    requested.set(key, {
      receiptLineId: line.receiptLineId, quantity: line.quantity, serialNumbers: line.serialNumbers === undefined ? undefined : readSerialNumbers(line.serialNumbers)
    });
  }
  return mongoose.connection.transaction(async session => {
    const receipt = await readReceipt(orgId, receiptId, session);
    const purchaseReceiveId = String(receipt._id);
    const returns = await SupplierReturn.find({ orgId, purchaseReceiveId }).session(session).lean();
    const existing = returns.find(record => record.requestId === input.requestId);
    if (existing) {
      if ((existing.source || 'QC Rejected') !== source || (existing.resolution || 'Credit') !== resolution || existing.billId !== billId || existing.reason !== reason || (existing.supplierReference || '') !== supplierReference ||
          existing.items.length !== requested.size || existing.items.some(line => {
            const inputLine = requested.get(line.putawayId || line.receiptLineId);
            const keys = new Set((inputLine?.serialNumbers || []).map(serialKey));
            const saved = line.serialNumbers || [];
            return inputLine?.receiptLineId !== line.receiptLineId || inputLine?.quantity !== line.quantity || keys.size !== saved.length || saved.some(serial => !keys.has(serialKey(serial)));
          })) {
        throw receiptError('This request ID belongs to a different supplier return');
      }
      return existing;
    }

    const available = new Map(quantities(receipt, returns).map(line => [line.lineId, line]));
    const stored = accepted ? await getStoredReturnSources(orgId, receipt, returns, session, billId) : [];
    const byPutaway = new Map(stored.map(line => [line.putawayId, line]));
    const totals = new Map<string, number>();
    const items: SupplierReturnLine[] = [...requested].map(([key, entry]) => {
      if (accepted) {
        const line = byPutaway.get(key);
        if (!line || line.lineId !== entry.receiptLineId || entry.quantity - line.available > 1e-10) {
          throw receiptError('Select an available completed putaway with sufficient eligible stock');
        }
        const combined = (totals.get(line.lineId) || 0) + entry.quantity;
        if (combined - line.creditable > 1e-10) throw receiptError('The selected quantity exceeds eligible stock on the receipt line');
        totals.set(line.lineId, combined);
        const serialNumbers = line.availableSerialNumbers
          ? selectReceiptSerials(entry.serialNumbers, entry.quantity, line.availableSerialNumbers, 'Serial is unavailable in this putaway bin')
          : undefined;
        if (!serialNumbers && entry.serialNumbers?.length) throw receiptError('This putaway does not track serial numbers', 400);
        return {
          receiptLineId: line.lineId, purchaseOrderLineId: line.purchaseOrderLineId, itemId: line.itemId,
          sku: line.sku || '', name: line.name || '', batchNumber: line.batchNumber, serialNumbers, quantity: entry.quantity,
          putawayId: line.putawayId, warehouseId: line.warehouseId, bin: line.bin
        };
      }
      const lineId = key;
      const { quantity } = entry;
      const source = available.get(lineId);
      if (!source || source.available <= 0 || quantity - source.available > 1e-10) {
        throw receiptError('Return quantity exceeds the available rejected quantity for ' + (source?.name || 'a receipt line'));
      }
      let serialNumbers: string[] | undefined;
      if (source.availableSerialNumbers) {
        serialNumbers = selectReceiptSerials(entry.serialNumbers, quantity, source.availableSerialNumbers,
          'Serial is not rejected on this GRN line or is already assigned to a return');
      } else if (entry.serialNumbers?.length) {
        throw receiptError('This rejected receipt line does not have serial numbers', 400);
      }
      return {
        receiptLineId: lineId, purchaseOrderLineId: source.purchaseOrderLineId, itemId: source.itemId,
        sku: source.sku || '', name: source.name || '', batchNumber: source.batchNumber, serialNumbers, quantity
      };
    });
    const vendorId = String(receipt.vendorId || receipt.vendor || '');
    if (!mongoose.isValidObjectId(vendorId) || !mongoose.isValidObjectId(receipt.purchaseOrderId) || !receipt.grnNumber) {
      throw receiptError('Reconcile the supplier and purchase order information on the GRN');
    }
    const vendor = await Vendor.findOne(scopedIdFilter(vendorId, orgId)).select('displayName companyName').session(session);
    if (!vendor) throw receiptError('The original supplier is unavailable');

    if (!accepted && !receipt.rejectedCustodyRecordedAt) {
      const inspectedAt = receipt.inspectedAt && new Date(receipt.inspectedAt);
      if (!inspectedAt || !Number.isFinite(inspectedAt.getTime())) {
        throw receiptError('Reconcile this older receipt before returning its rejected goods');
      }
      const inspector = String(receipt.inspectedBy || actor.userId);
      await recordRejectedReceiptCustody(orgId, {
        id: purchaseReceiveId, grnNumber: receipt.grnNumber, stagingDock: receipt.stagingDock,
        inspectedAt, items: rejectedLines(receipt)
      }, { userId: inspector, name: inspector, role: 'Inspector' }, session);
      await purchaseReceivesCollection().updateOne({ _id: receipt._id }, { $set: { rejectedCustodyRecordedAt: inspectedAt } }, { session });
    }

    const id = new mongoose.Types.ObjectId();
    return new SupplierReturn({
      _id: id, orgId, companyId: orgId, purchaseReceiveId, purchaseOrderId: String(receipt.purchaseOrderId),
      vendorId, vendorName: receipt.vendorName || vendor.displayName || vendor.companyName,
      grnNumber: receipt.grnNumber, poNumber: receipt.poNumber, stagingDock: receipt.stagingDock,
      returnNumber: 'RTV-' + id.toString().slice(-12).toUpperCase(), requestId: input.requestId, items, reason, supplierReference,
      source, resolution, billId, status: 'Ready to Dispatch', createdBy: { date: new Date(), actorId: actor.userId, actorName: actor.name }
    }).save({ session });
  });
}

export async function transitionSupplierReturn(orgId: string, receiptId: string, returnId: string,
  action: 'dispatch' | 'acknowledge' | 'cancel', value: unknown, actor: WarehouseActor, canDispatchBilled?: () => Promise<boolean>) {
  if (!mongoose.isValidObjectId(returnId)) throw receiptError('Supplier return not found', 404);
  const detail = action === 'cancel'
    ? requiredText(value, 'Cancellation reason', 500)
    : requiredText(value, action === 'dispatch' ? 'Dispatch or handover reference' : 'Supplier acknowledgement reference', 120);
  return mongoose.connection.transaction(async session => {
    const receipt = await readReceipt(orgId, receiptId, session);
    const doc = await SupplierReturn.findOne({ _id: returnId, orgId, purchaseReceiveId: String(receipt._id) }).session(session);
    if (!doc) throw receiptError('Supplier return not found', 404);
    const event = { date: new Date(), actorId: actor.userId, actorName: actor.name };
    if (action === 'dispatch') {
      if (doc.dispatch?.reference === detail) return doc;
      if (doc.status !== 'Ready to Dispatch') throw receiptError('Only returns ready to dispatch can be handed over');
      const accepted = doc.source === 'Accepted Stock';
      const receiptLines = new Map((receipt.items || []).map(line => [line.lineId, line]));
      if (accepted) {
        if (receipt.stockApplied !== false || !receipt.poNumber || !mongoose.isValidObjectId(receipt.purchaseOrderId) ||
            !['QC Passed', 'QC Partial'].includes(receipt.qcStatus || '') || ['Cancelled', 'Void'].includes(receipt.status || '')) {
          throw receiptError('Reconcile the original GRN before dispatch');
        }
        const billing = doc.billId ? undefined
          : await getSupplierReturnBilling(orgId, String(receipt.purchaseOrderId), receipt.poNumber, session, true);
        if (doc.billId) {
          if (canDispatchBilled && !await canDispatchBilled()) {
            throw receiptError('Restore the Vendor Credits feature in Books before dispatching this billed return', 403);
          }
          const credit = await recordBilledReturn(orgId, receipt, doc, event.date, session);
          if (credit) doc.vendorCreditId = String(credit._id);
        }
        let accrual = 0;
        for (const line of doc.items) {
          const received = receiptLines.get(line.receiptLineId);
          if (!received || received.itemId !== line.itemId) throw receiptError('The original GRN line is unavailable');
          if (billing) {
            line.accrualReversalMinor = applyUnbilledReturn(received, line.quantity, Boolean(receipt.accruedAt), billing);
            accrual += line.accrualReversalMinor;
          } else {
            received.returnedFromStock = Number(((received.returnedFromStock || 0) + line.quantity).toFixed(9));
            received.returnedBilledFromStock = Number(((received.returnedBilledFromStock || 0) + line.quantity).toFixed(9));
          }
          await deductReturnedStock(orgId, doc.purchaseReceiveId, line, session, { id: String(doc._id), date: event.date, actorId: event.actorId || '' });
        }
        doc.markModified('items');
        await postSupplierReturnAccrual(orgId, String(doc._id), doc.returnNumber, event.date, accrual, session);
        if (receipt.accruedAt || doc.billId) {
          const credited = doc.vendorCreditId ? await import('../models/VendorCredit').then(module => module.default.findOne({ _id: doc.vendorCreditId, orgId }).session(session)) : null;
          const difference = doc.items.reduce((sum, line) => sum + (line.carryingCostMinor || 0), 0) - (credited ? (credited.returnClearingBaseMinor ?? purchaseAmountMinor(credited.subTotal)) : accrual);
          if (difference) await postPurchaseMatch(orgId, { id: String(doc._id) + '_COST_VARIANCE', number: doc.returnNumber,
            type: 'PurchaseReceiptReturn', date: event.date,
            lines: difference > 0 ? [{ account: 'returnsVariance', debit: difference }, { account: 'inventory', credit: difference }] :
              [{ account: 'inventory', debit: -difference }, { account: 'returnsVariance', credit: -difference }]
          }, session);
        }
        await purchaseReceivesCollection().updateOne({ _id: receipt._id }, {
          $set: { items: receipt.items, updatedAt: event.date }
        }, { session });
      } else {
        if (!receipt.rejectedCustodyRecordedAt || !rejectedLines(receipt).length) throw receiptError('Reconcile rejected stock custody before dispatch');
        for (const line of doc.items) {
          await releaseRejectedSerials(orgId, doc.purchaseReceiveId, line.receiptLineId, line.serialNumbers || [], session);
        }
      }
      await StockLedger.insertMany(doc.items.map(line => ({
        orgId, companyId: orgId, itemId: mongoose.isValidObjectId(line.itemId) ? new mongoose.Types.ObjectId(line.itemId) : line.itemId, itemSku: line.sku, itemName: line.name,
        fromLocation: accepted ? { type: 'STORAGE_BIN', code: line.bin } : rejectedCustodyLocation(doc.grnNumber),
        toLocation: { type: 'VENDOR', code: doc.vendorId },
        bucketFrom: accepted ? 'ACTIVE_STORAGE_BINS' : 'QUARANTINE_QC', bucketTo: 'RETURNED_TO_SUPPLIER',
        warehouseId: line.warehouseId, putawayId: line.putawayId,
        quantity: line.quantity, valuationRate: accepted ? (line.carryingCostMinor || 0) / 100 / line.quantity : 0,
        totalValuation: accepted ? (line.carryingCostMinor || 0) / 100 : 0, costMovementId: line.costMovementId,
        referenceDocType: 'SUPPLIER_RETURN', referenceDocNumber: doc.returnNumber,
        purchaseReceiveId: doc.purchaseReceiveId, purchaseReceiveLineId: line.receiptLineId,
        batchNumber: line.batchNumber, serialNumbers: line.serialNumbers, actor, timestamp: event.date
      })), { session });
      doc.status = 'Dispatched';
      doc.dispatch = { ...event, reference: detail };
    } else if (action === 'acknowledge') {
      if (doc.acknowledgement?.reference === detail) return doc;
      if (doc.status !== 'Dispatched') throw receiptError('Only dispatched returns can be acknowledged');
      doc.status = 'Acknowledged';
      doc.acknowledgement = { ...event, reference: detail };
    } else {
      if (doc.cancellation?.reason === detail) return doc;
      if (doc.status !== 'Ready to Dispatch') throw receiptError('Only returns awaiting dispatch can be cancelled');
      doc.status = 'Cancelled';
      doc.cancellation = { ...event, reason: detail };
    }
    return doc.save({ session });
  });
}
