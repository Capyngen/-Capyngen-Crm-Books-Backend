import mongoose, { type ClientSession } from 'mongoose';
import { CurrencyService } from '../../books/services/currencyService';
import { receiptCostSnapshots } from './ReceiptCostSnapshot';
import Item from '../models/Item';
import StockLedger from '../models/StockLedger';
import SupplierReturn from '../models/SupplierReturn';
import { readSerialNumbers, reserveReceivedSerials, selectReceiptSerials, serialKey, updateReceiptSerialStatus } from './InboundSerialService';
import { receiptError } from './receiptError';
import PurchaseOrder from '../models/PurchaseOrder';
import Vendor from '../models/Vendor';
import { recordRejectedReceiptCustody, type WarehouseActor } from './RejectedReceiptCustody';
import { postPurchaseMatch, purchaseAmountMinor, supportsReceiptAccounting } from '../../books/services/PurchaseMatchLedger';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';

export { receiptError } from './receiptError';

interface IntakeLine {
  purchaseOrderLineId: string;
  received: number;
  batchNumber?: string;
  serialNumbers?: string[];
}

interface InspectionLine {
  receiptLineId: string;
  accepted: number;
  rejected: number;
  acceptedSerialNumbers?: string[];
}

export interface ReceiptLine {
  lineId: string;
  purchaseOrderLineId: string;
  itemId: string;
  sku: string;
  name: string;
  ordered: number;
  received: number;
  accepted: number;
  rejected: number;
  putawayQuantity: number;
  batchNumber?: string;
  serialNumbers?: string[];
  acceptedSerialNumbers?: string[];
  rejectedSerialNumbers?: string[];
  unitPrice: number;
  costBaseMinor?: number;
  costSourceMinor?: number; costSourceCurrency?: string; returnedSourceMinor?: number;
  costCurrency?: string;
  costExchangeRate?: number;
  accruedAmountMinor?: number;
  returnedFromStock?: number;
  returnedBilledFromStock?: number;
  returnedAccrualMinor?: number;
}

interface ReceivableLine {
  lineId: string;
  itemId: string;
  sku: string;
  name: string;
  ordered: number;
  remaining: number;
  unitPrice: number;
  trackingType?: string;
  replacementSource?: 'QC Rejected' | 'Accepted Stock';
}

export function purchaseReceivesCollection() {
  const db = mongoose.connection.db;
  if (!db) throw receiptError('Database is unavailable', 503);
  return db.collection('purchasereceives');
}

export function purchaseReceiptFilter(orgId: string, id: string) {
  return {
    $and: [
      buildTenantFilter(orgId),
      { $or: [
        ...(mongoose.isValidObjectId(id) ? [{ _id: new mongoose.Types.ObjectId(id) }] : []),
        { _id: id }, { id }, { grnNumber: id }
      ] }
    ]
  };
}

const purchaseOrderFilter = (orgId: string, id: string) => {
  if (!mongoose.isValidObjectId(id)) throw receiptError('Invalid purchase order ID', 400);
  return scopedIdFilter(id, orgId);
};

async function lockPurchaseOrder(orgId: string, id: string, session: ClientSession) {
  const po = await PurchaseOrder.findOneAndUpdate(
    purchaseOrderFilter(orgId, id),
    { $inc: { receiptRevision: 1 } },
    { session, returnDocument: 'after' }
  );
  if (!po) throw receiptError('Purchase order not found', 404);
  return po;
}

function checkStatus(po: { status?: string; approvalStatus?: string; deliveryDestination?: string }) {
  if (po.deliveryDestination === 'customer') {
    throw receiptError('Customer-direct purchase orders cannot be received into warehouse stock');
  }
  if (!['Issued', 'Open', 'Confirmed', 'Partially Received', 'Received', 'Billed'].includes(po.status || '') ||
      ['Pending', 'Rejected'].includes(po.approvalStatus || '')) {
    throw receiptError('Only issued purchase orders can receive goods');
  }
}

async function receivableLines(orgId: string, po: any, session?: ClientSession, replacementReturnId?: string): Promise<ReceivableLine[]> {
  const replacement = replacementReturnId && await SupplierReturn.findOne({
    _id: replacementReturnId, orgId, purchaseOrderId: String(po._id), status: 'Acknowledged', resolution: 'Replacement'
  }).session(session ?? null);
  if (replacementReturnId && !replacement) throw receiptError('No acknowledged replacement for this purchase order', 404);
  const replacementSource = replacement ? replacement.source || 'QC Rejected' : undefined;
  const replacementQuantities = new Map<string, number>();
  if (replacement) {
    for (const line of replacement.items) {
      replacementQuantities.set(line.purchaseOrderLineId,
        (replacementQuantities.get(line.purchaseOrderLineId) || 0) + line.quantity);
    }
  }
  const inputLines = po.lineItems || [];
  const itemIds = inputLines.flatMap((line: any) => line.itemId ? [line.itemId] : []);
  const items = await Item.find({ $and: [buildTenantFilter(orgId), { _id: { $in: itemIds } }] })
    .select('sku name type trackingType')
    .session(session ?? null)
    .lean();
  const byId = new Map(items.map(item => [String(item._id), item]));
  const lines: ReceivableLine[] = inputLines.flatMap((line: any) => {
    const item = byId.get(String(line.itemId));
    if (!item || item.type === 'service' || !line._id || !Number.isFinite(line.quantity) || line.quantity <= 0) return [];
    return [{
      lineId: String(line._id),
      itemId: String(item._id),
      sku: item.sku || '',
      name: item.name,
      ordered: line.quantity,
      remaining: replacement ? replacementQuantities.get(String(line._id)) || 0 : line.quantity,
      unitPrice: line.rate || 0,
      trackingType: item.trackingType, replacementSource
    }];
  });

  const poId = String(po._id);
  const receipts = await purchaseReceivesCollection().find({
    $and: [buildTenantFilter(orgId), {
      $or: [
        { purchaseOrderId: { $in: [po._id, poId] } },
        { purchaseOrderId: null, poNumber: po.poNumber }
      ]
    }],
    status: { $nin: ['Cancelled', 'Void'] },
    ...(replacementReturnId ? { replacementReturnId } : { replacementSource: { $ne: 'Accepted Stock' } })
  }, { session }).toArray();

  const byLine = new Map(lines.map(line => [line.lineId, line]));
  for (const receipt of receipts) {
    for (const previous of receipt.items || []) {
      const quantity = Number(receipt.qcStatus === 'Pending Inspection'
        ? previous.received
        : previous.accepted ?? previous.received ?? previous.receivedQuantity ?? previous.quantityReceived ?? 0);
      if (!Number.isFinite(quantity) || quantity <= 0) continue;

      if (previous.purchaseOrderLineId) {
        const line = byLine.get(String(previous.purchaseOrderLineId));
        if (!line || (previous.itemId && String(previous.itemId) !== line.itemId)) {
          throw receiptError('The purchase order lines no longer match an existing receipt');
        }
        line.remaining -= quantity;
        continue;
      }

      // Older receipts identify lines by item, SKU or name. An ambiguous match
      // needs reconciliation before the same order can receive more goods.
      const matches = lines.filter(line => (previous.itemId && String(previous.itemId) === line.itemId) ||
        (previous.sku && previous.sku === line.sku) ||
        (previous.name && previous.name === line.name));
      const target = matches.length === 1 ? matches[0] : (matches.length === 0 && lines.length === 1 ? lines[0] : undefined);
      if (!target) throw receiptError('An older GRN cannot be matched to a unique purchase order line');
      target.remaining -= quantity;
    }
  }

  const ordinaryRemaining = replacementSource === 'QC Rejected'
    ? new Map((await receivableLines(orgId, po, session)).map(line => [line.lineId, line.remaining]))
    : undefined;
  return lines.map(line => ({
    ...line, remaining: Math.max(0, Math.min(line.remaining, ordinaryRemaining ? ordinaryRemaining.get(line.lineId) || 0 : Infinity))
  }));
}

export async function getReceivablePurchaseOrder(orgId: string, id: string, replacementReturnId?: string) {
  if (replacementReturnId && !mongoose.isValidObjectId(replacementReturnId)) throw receiptError('Invalid supplier return', 400);
  const po = await PurchaseOrder.findOne(purchaseOrderFilter(orgId, id));
  if (!po) throw receiptError('Purchase order not found', 404);
  checkStatus(po);
  return { poNumber: po.poNumber, lines: await receivableLines(orgId, po, undefined, replacementReturnId) };
}

export async function receivePurchaseOrder(orgId: string, input: {
  purchaseOrderId: string;
  requestId?: string;
  replacementReturnId?: string;
  items?: IntakeLine[];
  stagingDock?: string;
}, actor: string) {
  const requestId = typeof input.requestId === 'string' ? input.requestId.trim() : '';
  const replacementReturnId = input.replacementReturnId;
  if (replacementReturnId !== undefined && (typeof replacementReturnId !== 'string' || !mongoose.isValidObjectId(replacementReturnId))) {
    throw receiptError('Invalid supplier return', 400);
  }
  if (requestId.length > 120) throw receiptError('Invalid receipt request ID', 400);

  return mongoose.connection.transaction(async session => {
    const po = await lockPurchaseOrder(orgId, input.purchaseOrderId, session);
    if (po.poType === 'Blanket') throw receiptError('Create and issue a linked call-off purchase order before receiving goods');
    const collection = purchaseReceivesCollection();
    if (requestId) {
      const existing = await collection.findOne({
        $and: [buildTenantFilter(orgId), { purchaseOrderId: po._id, requestId }]
      }, { session });
      if (existing) {
        if ((existing.replacementReturnId || undefined) !== replacementReturnId) {
          throw receiptError('This request already recorded a different receipt');
        }
        const savedLines: ReceiptLine[] = existing.items || [];
        if (savedLines.some(line => line.serialNumbers?.length)) {
          if (!Array.isArray(input.items) || input.items.length !== savedLines.length) {
            throw receiptError('This request already recorded a different serial receipt');
          }
          const submitted = new Map(input.items.map(line => [line?.purchaseOrderLineId, line]));
          for (const line of savedLines) {
            const entry = submitted.get(line.purchaseOrderLineId);
            const serials = entry?.serialNumbers === undefined ? [] : readSerialNumbers(entry.serialNumbers);
            const savedSerials = line.serialNumbers || [];
            const keys = new Set(serials.map(serialKey));
            if (entry?.received !== line.received || keys.size !== savedSerials.length ||
                savedSerials.some(serial => !keys.has(serialKey(serial)))) {
              throw receiptError('This request already recorded a different serial receipt');
            }
          }
        }
        return existing;
      }
    }
    checkStatus(po);

    const available = await receivableLines(orgId, po, session, replacementReturnId);
    const byLine = new Map(available.map(line => [line.lineId, line]));
    if (input.items !== undefined && (!Array.isArray(input.items) || !input.items.length)) {
      throw receiptError('At least one receipt line is required', 400);
    }
    const selected: IntakeLine[] = input.items ?? available.filter(line => line.remaining > 0)
      .map(line => ({ purchaseOrderLineId: line.lineId, received: line.remaining }));
    if (!selected.length) throw receiptError('No quantity remains open on this purchase order');

    const seen = new Set<string>();
    const lines: ReceiptLine[] = selected.map(entry => {
      const line = byLine.get(entry?.purchaseOrderLineId);
      if (!line || seen.has(line.lineId)) throw receiptError('Select each valid purchase order line only once', 400);
      seen.add(line.lineId);
      const received = entry.received;
      if (!Number.isFinite(received) || received <= 0) throw receiptError('Received quantity must be greater than zero', 400);
      if (received > line.remaining + 1e-9) throw receiptError('Received quantity exceeds the open quantity for ' + line.name);

      const batchNumber = 'batchNumber' in entry && typeof entry.batchNumber === 'string' ? entry.batchNumber.trim() : '';
      let serialNumbers: string[] | undefined;
      if (line.trackingType === 'Serial') {
        serialNumbers = readSerialNumbers(entry.serialNumbers);
        if (!Number.isSafeInteger(received) || serialNumbers.length !== received) {
          throw receiptError('Enter exactly one serial number per received unit for ' + line.name, 400);
        }
      } else if (entry.serialNumbers !== undefined && readSerialNumbers(entry.serialNumbers).length) {
        throw receiptError('Only serial-tracked items can receive serial numbers', 400);
      }
      if (line.trackingType === 'Batch' && !batchNumber) throw receiptError('Enter a batch number for ' + line.name, 400);
      return {
        lineId: new mongoose.Types.ObjectId().toString(),
        purchaseOrderLineId: line.lineId,
        itemId: line.itemId,
        sku: line.sku,
        name: line.name,
        ordered: line.ordered,
        received,
        accepted: 0,
        rejected: 0,
        putawayQuantity: 0,
        batchNumber,
        ...(serialNumbers ? { serialNumbers } : {}),
        unitPrice: line.unitPrice
      };
    });

    const vendor = await Vendor.findOne(scopedIdFilter(String(po.vendorId), orgId))
      .select('displayName companyName').session(session);
    const id = new mongoose.Types.ObjectId();
    const now = new Date();
    const grnNumber = 'GRN-' + id.toString().slice(-12).toUpperCase();
    const document = {
      _id: id,
      orgId,
      companyId: po.companyId || orgId,
      grnNumber,
      receiveNumber: grnNumber,
      purchaseOrderId: po._id,
      poNumber: po.poNumber,
      vendor: po.vendorId,
      vendorName: vendor?.displayName || vendor?.companyName || po.get('vendorName') || '',
      warehouse: po.get('warehouse'),
      warehouseName: po.get('warehouseName'),
      stagingDock: typeof input.stagingDock === 'string' ? input.stagingDock.trim() : '',
      receivedQty: lines.reduce((total, line) => total + line.received, 0),
      qcStatus: 'Pending Inspection',
      status: 'Pending Inspection',
      stockApplied: false,
      requestId: requestId || undefined,
      replacementReturnId: replacementReturnId || null,
      replacementSource: available[0]?.replacementSource,
      receivedBy: actor,
      items: lines,
      date: now.toISOString().split('T')[0],
      receiveDate: now,
      createdAt: now,
      updatedAt: now
    };
    await reserveReceivedSerials(orgId, String(id), lines, session);
    const serialLines = lines.filter(line => line.serialNumbers?.length);
    if (serialLines.length) await StockLedger.insertMany(serialLines.map(line => ({
      orgId, companyId: orgId, itemId: new mongoose.Types.ObjectId(line.itemId), itemSku: line.sku, itemName: line.name,
      fromLocation: { type: 'VENDOR', code: String(po.vendorId) },
      toLocation: { type: 'DOCK_BAY', code: document.stagingDock || 'INBOUND_DOCK' },
      bucketFrom: 'SUPPLIER', bucketTo: 'INBOUND_DOCK', quantity: line.received, valuationRate: 0, totalValuation: 0,
      serialNumbers: line.serialNumbers, referenceDocType: 'PURCHASE_RECEIVE', referenceDocNumber: grnNumber,
      purchaseReceiveId: String(id), purchaseReceiveLineId: line.lineId,
      actor: { userId: actor, name: actor, role: 'Receiving' }, timestamp: now
    })), { session });
    await collection.insertOne(document, { session });
    if (po.status !== 'Billed' && po.status !== 'Received') {
      await po.updateOne({ $set: { status: 'Partially Received' } }, { session });
    }
    return document;
  });
}

export async function confirmPurchaseReceiptPrint(orgId: string, id: string, actor: string) {
  const collection = purchaseReceivesCollection();
  const scope = purchaseReceiptFilter(orgId, id);
  const receipt = await collection.findOneAndUpdate(
    { $and: [scope, { qcStatus: 'Pending Inspection', printConfirmedAt: null }] },
    { $set: { printConfirmedAt: new Date(), printConfirmedBy: actor, updatedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (receipt) return receipt;
  const existing = await collection.findOne(scope);
  if (!existing) throw receiptError('Purchase receipt not found', 404);
  if (existing.printConfirmedAt) return existing;
  throw receiptError('Only a receipt awaiting inspection can be confirmed as printed');
}

export async function inspectPurchaseReceipt(orgId: string, id: string, input: unknown, actor: string, booksEnabled = false, warehouseActor?: WarehouseActor) {
  if (!Array.isArray(input)) throw receiptError('Inspection lines are required', 400);
  const submitted = input as InspectionLine[];

  return mongoose.connection.transaction(async session => {
    const collection = purchaseReceivesCollection();
    const receipt = await collection.findOne(purchaseReceiptFilter(orgId, id), { session });
    if (!receipt) throw receiptError('Purchase receipt not found', 404);
    if (receipt.qcStatus !== 'Pending Inspection') throw receiptError('This receipt is not awaiting inspection');
    if (!receipt.printConfirmedAt) throw receiptError('Confirm that the GRN slip was printed before inspection');
    const po = await lockPurchaseOrder(orgId, String(receipt.purchaseOrderId), session);
    if (po.status === 'Cancelled') throw receiptError('The purchase order is cancelled');

    const originals: ReceiptLine[] = receipt.items;
    const byId = new Map(submitted.map(line => [line?.receiptLineId, line]));
    if (submitted.length !== originals.length || byId.size !== originals.length) {
      throw receiptError('Inspect each receipt line exactly once', 400);
    }
    const lines = originals.map(line => {
      const result = byId.get(line.lineId);
      if (!result || !Number.isFinite(result.accepted) || !Number.isFinite(result.rejected) ||
          result.accepted < 0 || result.rejected < 0 ||
          Math.abs(result.accepted + result.rejected - line.received) > 1e-9) {
        throw receiptError('Accepted plus rejected must equal the received quantity for ' + line.name, 400);
      }
      if (line.serialNumbers?.length) {
        if (!Number.isSafeInteger(result.rejected) || result.accepted + result.rejected !== line.serialNumbers.length) {
          throw receiptError('The inspection must account for each received serial for ' + line.name, 400);
        }
        const acceptedSerialNumbers = selectReceiptSerials(result.acceptedSerialNumbers, result.accepted, line.serialNumbers,
          'Serial number is not on this receipt line');
        const acceptedKeys = new Set(acceptedSerialNumbers.map(serialKey));
        const rejectedSerialNumbers = line.serialNumbers.filter(serial => !acceptedKeys.has(serialKey(serial)));
        return { ...line, accepted: result.accepted, rejected: result.rejected, acceptedSerialNumbers, rejectedSerialNumbers };
      }
      return { ...line, accepted: result.accepted, rejected: result.rejected };
    });

    const accepted = lines.reduce((total, line) => total + line.accepted, 0);
    const rejected = lines.reduce((total, line) => total + line.rejected, 0);
    const now = new Date();
    const baseCurrency = await CurrencyService.getBaseCurrency(orgId);
    const accrue = booksEnabled && accepted > 0 && supportsReceiptAccounting(po, baseCurrency);
    const exchangeRate = po.currency === baseCurrency ? 1 : await CurrencyService.getExchangeRate(orgId, po.currency, now);
    const priorReceipts = await collection.find({ $and: [buildTenantFilter(orgId), { purchaseOrderId: { $in: [po._id, String(po._id)] }, _id: { $ne: receipt._id }, qcStatus: { $in: ['QC Passed', 'QC Partial'] }, status: { $nin: ['Cancelled', 'Void'] } }] }, { session }).toArray();
    const priorAccepted = new Map<string, number>();
    for (const previous of priorReceipts) for (const line of (previous.items || []) as ReceiptLine[]) priorAccepted.set(line.purchaseOrderLineId, (priorAccepted.get(line.purchaseOrderLineId) || 0) + line.accepted - (line.returnedFromStock || 0));
    const costedLines = receiptCostSnapshots(po, lines, baseCurrency, exchangeRate, priorAccepted);
    const accountingLines = accrue ? costedLines.map(line => ({
      ...line,
      accruedAmountMinor: line.costBaseMinor
    })) : costedLines;
    if (accrue) {
      const amount = accountingLines.reduce((sum, line) => sum + (line.accruedAmountMinor ?? 0), 0);
      await postPurchaseMatch(orgId, {
        id: String(receipt._id), number: String(receipt.grnNumber), type: 'PurchaseReceipt', date: now,
        lines: [{ account: 'inventory', debit: amount }, { account: 'grni', credit: amount }]
      }, session);
    }
    for (const line of lines) {
      if (!line.serialNumbers?.length) continue;
      await updateReceiptSerialStatus(orgId, String(receipt._id), line.lineId, line.acceptedSerialNumbers || [], 'Pending Inspection', 'Accepted', session);
      await updateReceiptSerialStatus(orgId, String(receipt._id), line.lineId, line.rejectedSerialNumbers || [], 'Pending Inspection', 'Rejected', session);
    }
    if (rejected > 0) {
      await recordRejectedReceiptCustody(orgId, {
        id: String(receipt._id), grnNumber: receipt.grnNumber, stagingDock: receipt.stagingDock,
        inspectedAt: now, items: accountingLines
      }, warehouseActor ?? { userId: actor, name: actor, role: 'Inspector' }, session);
    }
    const updated = {
      items: accountingLines,
      ...(accrue ? { accruedAt: now } : {}),
      ...(rejected > 0 ? { rejectedCustodyRecordedAt: now } : {}),
      acceptedQty: accepted,
      rejectedQty: rejected,
      status: accepted > 0 ? 'Putaway Pending' : 'Rejected',
      qcStatus: rejected === 0 ? 'QC Passed' : accepted > 0 ? 'QC Partial' : 'QC Rejected',
      inspectedBy: actor,
      inspectedAt: now,
      updatedAt: now
    };
    await collection.updateOne({ _id: receipt._id }, { $set: updated }, { session });
    const remaining = await receivableLines(orgId, po, session);
    const pending = await collection.findOne({
      $and: [buildTenantFilter(orgId), { purchaseOrderId: po._id, qcStatus: 'Pending Inspection', replacementSource: { $ne: 'Accepted Stock' } }]
    }, { session, projection: { _id: 1 } });
    if (po.status !== 'Billed') {
      const complete = remaining.length > 0 && remaining.every(line => line.remaining <= 1e-9) && !pending;
      await po.updateOne({ $set: { status: complete ? 'Received' : 'Partially Received' } }, { session });
    }
    return { ...receipt, ...updated };
  });
}

