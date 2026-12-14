import mongoose, { type ClientSession } from 'mongoose';
import { recordInventoryCost } from './InventoryCostService';
import Item, { type IItem } from '../models/Item';
import Putaway from '../models/Putaway';
import StockLedger from '../models/StockLedger';
import Warehouse from '../models/Warehouse';
import { addSerialsToItem, readSerialNumbers, selectReceiptSerials, serialKey, updateReceiptSerialStatus } from './InboundSerialService';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import { purchaseReceiptFilter, purchaseReceivesCollection, receiptError, type ReceiptLine } from './PurchaseReceivingService';

async function lockReceipt(orgId: string, id: string, session: ClientSession) {
  const receipt = await purchaseReceivesCollection().findOneAndUpdate(
    purchaseReceiptFilter(orgId, id),
    { $inc: { putawayRevision: 1 } },
    { session, returnDocument: 'after' }
  );
  if (!receipt) throw receiptError('Purchase receipt not found', 404);
  return receipt;
}

async function storageLocation(orgId: string, warehouseId: string, binCode: string, session: ClientSession) {
  if (!mongoose.isValidObjectId(warehouseId)) throw receiptError('Select an active warehouse', 400);
  if (!binCode) throw receiptError('Enter a destination bin', 400);
  const warehouse = await Warehouse.findOne({
    $and: [scopedIdFilter(warehouseId, orgId), { status: 'Active' }]
  }).session(session);
  if (!warehouse) throw receiptError('Warehouse is unavailable', 404);
  if (['Quarantine', 'Damaged', 'Transit'].includes(warehouse.type)) {
    throw receiptError('Select a warehouse that can hold sellable stock');
  }
  const bin = warehouse.bins?.find((entry: { binCode: string }) => entry.binCode === binCode);
  if (!bin || bin.status !== 'Active' || bin.isQuarantine || bin.isDamaged) {
    throw receiptError('Select an active storage bin in the chosen warehouse');
  }
  return warehouse;
}

async function availablePutawayLines(
  orgId: string, receiptId: unknown, receiptLines: ReceiptLine[], session?: ClientSession
) {
  const tasks = await Putaway.find({
    $and: [buildTenantFilter(orgId), { purchaseReceive: receiptId, status: { $ne: 'Cancelled' } }]
  }).select('receiptLineId serialNumbers quantity').session(session ?? null).lean();
  const assigned = new Map<string, { quantity: number; serials: Set<string> }>();
  for (const task of tasks) {
    if (!task.receiptLineId) continue;
    const line = assigned.get(task.receiptLineId) || { quantity: 0, serials: new Set<string>() };
    line.quantity += task.quantity;
    for (const serial of task.serialNumbers || []) line.serials.add(serialKey(serial));
    assigned.set(task.receiptLineId, line);
  }
  return receiptLines.filter(line => line.lineId && line.accepted > 0).map(line => {
    const allocated = assigned.get(line.lineId);
    return {
      ...line,
      availableQuantity: Math.max(0, line.accepted - Math.max(allocated?.quantity || 0, line.putawayQuantity || 0)),
      ...(line.serialNumbers?.length ? {
        availableSerialNumbers: (line.acceptedSerialNumbers || []).filter(serial => !allocated?.serials.has(serialKey(serial)))
      } : {})
    };
  });
}

export async function getReceivingPutawayLines(orgId: string, id: string) {
  const receipt = await purchaseReceivesCollection().findOne(purchaseReceiptFilter(orgId, id));
  if (!receipt) throw receiptError('Purchase receipt not found', 404);
  if (!['QC Passed', 'QC Partial'].includes(receipt.qcStatus)) return [];
  return availablePutawayLines(orgId, receipt._id, receipt.items || []);
}

export async function createReceivingPutaway(orgId: string, input: {
  purchaseReceive?: string;
  grnNumber?: string;
  receiptLineId?: string;
  quantity: number;
  warehouseId: string;
  targetBin: string;
  notes?: string;
  serialNumbers?: string[];
}) {
  const targetBin = typeof input.targetBin === 'string' ? input.targetBin.trim() : '';
  const quantity = input.quantity;
  if (!Number.isFinite(quantity) || quantity <= 0) throw receiptError('Putaway quantity must be greater than zero', 400);

  return mongoose.connection.transaction(async session => {
    const receipt = await lockReceipt(orgId, String(input.purchaseReceive || input.grnNumber || ''), session);
    if (!['QC Passed', 'QC Partial'].includes(receipt.qcStatus)) {
      throw receiptError('Complete quality inspection before putting away goods');
    }
    const lines = await availablePutawayLines(orgId, receipt._id, receipt.items || [], session);
    const line = input.receiptLineId
      ? lines.find((entry: any) => entry.lineId === input.receiptLineId)
      : lines.length === 1 ? lines[0] : undefined;
    if (!line) throw receiptError('Select an accepted GRN line with a linked item', 400);
    const warehouse = await storageLocation(orgId, input.warehouseId, targetBin, session);

    if (quantity > line.availableQuantity + 1e-9) {
      throw receiptError('Putaway quantity exceeds the unassigned accepted quantity');
    }
    let serialNumbers: string[] | undefined;
    if (line.availableSerialNumbers) {
      serialNumbers = selectReceiptSerials(input.serialNumbers, quantity, line.availableSerialNumbers,
        'Serial is not accepted or is already assigned to putaway');
    } else if (input.serialNumbers !== undefined && readSerialNumbers(input.serialNumbers).length) {
      throw receiptError('This GRN line does not have serial numbers', 400);
    }

    const id = new mongoose.Types.ObjectId();
    return new Putaway({
      _id: id,
      orgId,
      companyId: orgId,
      putawayNumber: 'PW-' + id.toString().slice(-12).toUpperCase(),
      purchaseReceive: receipt._id,
      grnNumber: receipt.grnNumber,
      receiptLineId: line.lineId,
      warehouseId: warehouse._id,
      vendor: receipt.vendor,
      vendorName: receipt.vendorName,
      item: line.itemId,
      itemName: line.name,
      itemSku: line.sku,
      quantity,
      stagingDock: receipt.stagingDock,
      targetBin,
      batchNumber: line.batchNumber,
      serialNumbers,
      notes: typeof input.notes === 'string' ? input.notes.trim() : '',
      status: 'Pending Putaway'
    }).save({ session });
  });
}

export async function completeReceivingPutaway(orgId: string, id: string, actor: {
  userId?: string;
  name: string;
  role: string;
}) {
  return mongoose.connection.transaction(async session => {
    const doc = await Putaway.findOne({
      $and: [buildTenantFilter(orgId), { $or: [
        ...(mongoose.isValidObjectId(id) ? [{ _id: id }] : []),
        { putawayNumber: id }, { order: id }
      ] }]
    }).session(session);
    if (!doc) throw receiptError('Putaway not found', 404);
    if (doc.status === 'Put Away Completed') return doc;
    if (doc.status !== 'Pending Putaway') throw receiptError('Only pending putaway tasks can be completed');

    const receipt = await lockReceipt(orgId, String(doc.purchaseReceive || doc.grnNumber || ''), session);
    if (!['QC Passed', 'QC Partial'].includes(receipt.qcStatus)) throw receiptError('Complete quality inspection first');
    const quantity = Number(doc.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) throw receiptError('Putaway quantity is invalid', 400);
    const line = doc.receiptLineId ? (receipt.items || []).find((entry: any) => entry.lineId === doc.receiptLineId) : undefined;
    if (!doc.receiptLineId && (receipt.stockApplied !== true || receipt.items?.some((entry: any) => entry.lineId))) {
      throw receiptError('Reconcile this older task with its receipt before completing it');
    }
    const itemId = line?.itemId || (mongoose.isValidObjectId(doc.item) ? String(doc.item) : '');
    const itemCriteria = itemId ? { _id: itemId } : doc.itemSku ? { sku: doc.itemSku } : { name: doc.itemName || '' };
    const item: IItem | null = await Item.findOne({ $and: [buildTenantFilter(orgId), itemCriteria] }).session(session);
    if (!item) throw receiptError('Putaway item not found', 404);

    const now = new Date();
    if (doc.receiptLineId) {
      if (!line || (line.putawayQuantity || 0) + quantity > line.accepted + 1e-9) {
        throw receiptError('Putaway exceeds the accepted receipt quantity');
      }
      const hasSerials = Boolean(line.serialNumbers?.length);
      if (hasSerials !== (item.trackingType === 'Serial') || (hasSerials && receipt.stockApplied)) {
        throw receiptError('Reconcile the item tracking and original GRN before completing putaway');
      }
      const warehouse = await storageLocation(orgId, String(doc.warehouseId || ''), doc.targetBin, session);
      const warehouseId = String(warehouse._id);
      if (hasSerials) {
        const serials = selectReceiptSerials(doc.serialNumbers, quantity, line.acceptedSerialNumbers || [],
          'Serial is not accepted on this receipt line');
        await updateReceiptSerialStatus(orgId, String(receipt._id), line.lineId, serials, 'Accepted', 'Stored', session);
        addSerialsToItem(item, serials, warehouseId, doc.targetBin, now);
      }
      item.warehouseStock ??= [];
      const binBalance = item.warehouseStock.find(entry =>
        String(entry.warehouse) === warehouseId && entry.bin === doc.targetBin);
      if (binBalance) {
        binBalance.stockOnHand += quantity;
        binBalance.availableStock = Math.max(0, binBalance.stockOnHand - (binBalance.committedStock ?? 0));
      } else {
        item.warehouseStock.push({
          warehouse: warehouseId,
          warehouseName: warehouse.name,
          bin: doc.targetBin,
          stockOnHand: quantity,
          availableStock: quantity,
          committedStock: 0
        });
      }
      if (item.trackingType === 'Batch') {
        if (!line.batchNumber) throw receiptError('Batch number is required to complete putaway');
        item.batches ??= [];
        const batch = item.batches.find(entry => entry.batchNo === line.batchNumber &&
          entry.warehouse === warehouseId && entry.bin === doc.targetBin && entry.status === 'Active');
        if (batch) batch.quantity += quantity;
        else item.batches.push({ batchNo: line.batchNumber, warehouse: warehouseId, bin: doc.targetBin, quantity, status: 'Active' });
      }
      line.putawayQuantity = (line.putawayQuantity || 0) + quantity;
    }

    // Older PO conversion receipts already added stock before putting it away.
    // Their remaining putaway only records the movement.
    if (!receipt.stockApplied) {
      if (!line || !Number.isSafeInteger(line.costBaseMinor) || !line.costCurrency || !line.accepted)
        throw receiptError('Reconcile the accepted receipt carrying-cost snapshot before putting away this legacy stock');
      const beforeQuantity = (line.putawayQuantity || 0) - quantity;
      const valueMinor = Math.round(line.costBaseMinor! * (beforeQuantity + quantity) / line.accepted) -
        Math.round(line.costBaseMinor! * beforeQuantity / line.accepted);
      await recordInventoryCost(orgId, String(item._id), {
        key: 'putaway:' + String(doc._id), type: 'PurchaseReceipt', id: String(receipt._id), date: now,
        actorId: actor.userId || ''
      }, { quantity, valueMinor, warehouseId: String(doc.warehouseId), batchNumber: line.batchNumber, receiptLineId: line.lineId }, session);
      const canonical = item.$isDefault('stock') ? undefined : item.stock;
      const updated = (canonical ?? item.stockOnHand ?? item.stockQuantity ?? item.currentStock ?? 0) + quantity;
      item.stock = updated;
      item.stockOnHand = updated;
      item.stockQuantity = updated;
      item.currentStock = updated;
      await item.save({ session });
    }

    const rate = line?.unitPrice ?? item.get('costPrice') ?? item.purchaseRate ?? 0;
    await new StockLedger({
      orgId,
      companyId: orgId,
      itemId: item._id,
      itemSku: item.sku,
      itemName: item.name,
      fromLocation: { type: 'DOCK_BAY', code: doc.stagingDock || 'INBOUND_DOCK' },
      toLocation: { type: 'STORAGE_BIN', code: doc.targetBin },
      bucketFrom: 'INBOUND_DOCK',
      bucketTo: 'ACTIVE_STORAGE_BINS',
      quantity,
      valuationRate: rate,
      totalValuation: quantity * rate,
      referenceDocType: 'PUTAWAY',
      referenceDocNumber: doc.putawayNumber,
      batchNumber: doc.batchNumber,
      serialNumbers: doc.serialNumbers,
      purchaseReceiveId: String(receipt._id), purchaseReceiveLineId: doc.receiptLineId,
      actor,
      timestamp: now
    }).save({ session });

    doc.status = 'Put Away Completed';
    doc.completedAt = now;
    doc.completedBy = actor.name;
    await doc.save({ session });
    if (line) {
      const complete = receipt.items.every((entry: any) => (entry.putawayQuantity || 0) >= entry.accepted - 1e-9);
      await purchaseReceivesCollection().updateOne({ _id: receipt._id }, {
        $set: {
          items: receipt.items,
          status: complete ? 'Put Away Completed' : 'Putaway Pending',
          updatedAt: now
        }
      }, { session });
    }
    return doc;
  });
}

