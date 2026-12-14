import { consumeInventoryCost, recordInventoryCost } from './InventoryCostService';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import { lockAccountingState } from '../../books/services/accountingState';
import { createHash } from 'node:crypto';
import mongoose, { type ClientSession } from 'mongoose';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { postPurchaseMatch, purchaseAmountMinor } from '../../books/services/PurchaseMatchLedger';
import Item, { type IItem } from '../models/Item';
import StockLedger from '../models/StockLedger';
import TransferOrder, { type ITransferOrderItem } from '../models/TransferOrder';
import Warehouse from '../models/Warehouse';
import { readSerialNumbers, selectReceiptSerials, serialKey } from './InboundSerialService';
import { receiptError } from './receiptError';
import type { WarehouseActor } from './RejectedReceiptCustody';

const roundQuantity = (quantity: number) => Number(quantity.toFixed(9));

export function currentItemStock(item: IItem) {
  return (item.$isDefault('stock') ? undefined : item.stock) ?? item.stockOnHand ?? item.stockQuantity ?? item.currentStock ?? 0;
}

export function setItemStock(item: IItem, quantity: number) {
  item.stock = item.stockOnHand = item.stockQuantity = item.currentStock = roundQuantity(quantity);
}

export function binStock(item: IItem, warehouseId: string, bin: string) {
  return item.warehouseStock?.find(balance => String(balance.warehouse) === warehouseId && (balance.bin || '') === bin);
}

export function addToBin(item: IItem, warehouseId: string, warehouseName: string, bin: string, quantity: number) {
  const balance = binStock(item, warehouseId, bin);
  if (balance) {
    balance.stockOnHand = roundQuantity(balance.stockOnHand + quantity);
    balance.availableStock = Math.max(0, balance.stockOnHand - (balance.committedStock || 0));
  } else {
    item.warehouseStock ??= [];
    item.warehouseStock.push({ warehouse: warehouseId, warehouseName, bin, stockOnHand: quantity, availableStock: quantity, committedStock: 0 });
  }
}

export async function activeTransferWarehouse(orgId: string, id: string, session?: ClientSession) {
  const warehouse = await Warehouse.findOne({
    ...scopedIdFilter(id, orgId), status: 'Active', type: { $nin: ['Damaged', 'Quarantine', 'Transit'] }
  }).session(session ?? null);
  if (!warehouse) throw receiptError('Select an active storage warehouse');
  return warehouse;
}

export function assertActiveStorageBin(warehouse: { bins?: { binCode: string; status: string; isDamaged?: boolean; isQuarantine?: boolean }[] }, bin: string) {
  if (!warehouse.bins?.some(location => location.binCode === bin && location.status === 'Active' &&
      !location.isDamaged && !location.isQuarantine)) {
    throw receiptError('Select an active storage bin at the selected warehouse');
  }
}

async function transferItem(orgId: string, line: ITransferOrderItem, session: ClientSession): Promise<IItem> {
  const item = await Item.findOne(scopedIdFilter(String(line.item), orgId)).session(session);
  if (!item) throw receiptError('A transfer item is unavailable');
  return item;
}

export async function dispatchWarehouseTransfer(orgId: string, id: string, input: {
  carrier?: string; trackingNumber?: string;
}, actor: WarehouseActor, booksEnabled: boolean) {
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const order = await TransferOrder.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!order) throw receiptError('Transfer order not found', 404);
    if (order.dispatchDate && ['In Transit', 'Received'].includes(order.status)) return order;
    if (!['Draft', 'In Transit'].includes(order.status) || ['Pending', 'Rejected'].includes(order.approvalStatus || '')) {
      throw receiptError('This transfer must be approved before dispatch');
    }
    const sourceId = String(order.fromWarehouse);
    const targetId = String(order.toWarehouse);
    if (sourceId === targetId || !order.items.length) throw receiptError('Select different warehouses and at least one item', 400);
    const source = await activeTransferWarehouse(orgId, sourceId, session);
    const target = await activeTransferWarehouse(orgId, targetId, session);
    const date = new Date();
    order.carrier = typeof input.carrier === 'string' ? input.carrier.trim() : order.carrier;
    order.trackingNumber = typeof input.trackingNumber === 'string' ? input.trackingNumber.trim() : order.trackingNumber;
    order.status = 'In Transit'; order.dispatchDate = date;
    await order.save({ session });
    let value = 0;
    for (const line of order.items as ITransferOrderItem[]) {
      const item = await transferItem(orgId, line, session);
      const quantity = line.quantity;
      const sourceBin = line.fromBin?.trim() || '';
      const targetBin = line.toBin?.trim() || '';
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity !== roundQuantity(quantity)) {
        throw receiptError('Enter a valid positive transfer quantity');
      }
      if (sourceBin || item.trackingType === 'Serial') assertActiveStorageBin(source, sourceBin);
      if (targetBin || item.trackingType === 'Serial') assertActiveStorageBin(target, targetBin);
      const balance = binStock(item, sourceId, sourceBin);
      const total = currentItemStock(item);
      if (!balance || quantity - Math.min(total, balance.stockOnHand - (balance.committedStock || 0)) > 1e-10) {
        throw receiptError('Insufficient available stock in the source bin for ' + item.name);
      }
      if (item.trackingType === 'Serial') {
        const serials = item.serialNumbers?.filter(serial =>
          serial.status === 'Available' && serial.warehouse === sourceId && serial.bin === sourceBin
        ) || [];
        line.serialNumbers = selectReceiptSerials(line.serialNumbers, quantity, serials.map(serial => serial.serialNo),
          'Serial is unavailable in the source bin');
        const keys = new Set(line.serialNumbers.map(serialKey));
        for (const serial of serials.filter(serial => keys.has(serialKey(serial.serialNo)))) {
          serial.status = 'In Transit';
          serial.transferId = id;
        }
      } else if (line.serialNumbers?.length) {
        throw receiptError('This item does not track serial numbers', 400);
      }
      let batchExpiryDate: string | undefined, batchMfgDate: string | undefined;
      if (item.trackingType === 'Batch') {
        const batch = item.batches?.find(entry => entry.status === 'Active' && entry.batchNo === line.batchNo &&
          entry.warehouse === sourceId && (entry.bin || '') === sourceBin);
        if (!batch || batch.quantity - (batch.committedQuantity || 0) < quantity) throw receiptError('Select a source batch with sufficient stock for ' + item.name);
        batchExpiryDate = batch.expiryDate; batchMfgDate = batch.mfgDate;
        if (batchExpiryDate && new Date(batchExpiryDate).toISOString().slice(0, 10) < date.toISOString().slice(0, 10)) throw receiptError('Expired batches cannot be transferred as available stock');
        batch.quantity = roundQuantity(batch.quantity - quantity);
      }
      const cost = await consumeInventoryCost(orgId, String(item._id), { key: id + ':' + String(line._id), type: 'TransferDispatch', id, date, actorId: actor.userId || '' },
        { quantity, physicalStockBefore: total, batchNumber: line.batchNo, serialNumbers: line.serialNumbers }, session);
      const transit = await recordInventoryCost(orgId, String(item._id), { key: 'transit:' + id + ':' + String(line._id), type: 'TransferDispatch', id, date, actorId: actor.userId || '' },
        { quantity, valueMinor: cost.valueMinor, custody: 'Transit', warehouseId: sourceId, batchNumber: line.batchNo, expiryDate: batchExpiryDate ? new Date(batchExpiryDate) : undefined, parentMovementId: String(cost._id) }, session);
      (line as any).batchExpiryDate = batchExpiryDate; (line as any).batchMfgDate = batchMfgDate;
      line.costMovementId = cost._id; line.transitCostLayerId = transit._id;
      balance.stockOnHand = roundQuantity(balance.stockOnHand - quantity);
      balance.availableStock = Math.max(0, balance.stockOnHand - (balance.committedStock || 0));
      setItemStock(item, total - quantity);
      await item.save({ session });

      line.fromBin = sourceBin;
      line.toBin = targetBin;
      line.unitCost = cost.valueMinor / 100 / quantity;
      line.dispatchedAmountMinor = cost.valueMinor;
      await order.save({ session });
      value += line.dispatchedAmountMinor;
      await new StockLedger({
        orgId, companyId: orgId, itemId: item._id, itemSku: item.sku, itemName: item.name, warehouseId: sourceId,
        fromLocation: { type: 'STORAGE_BIN', code: sourceBin || sourceId }, toLocation: { type: 'TRANSFER', code: order.transferNumber },
        bucketFrom: 'ACTIVE_STORAGE_BINS', bucketTo: 'IN_TRANSIT', quantity,
        batchNumber: line.batchNo, serialNumbers: line.serialNumbers, valuationRate: line.unitCost,
        totalValuation: line.dispatchedAmountMinor / 100, costMovementId: cost._id, referenceDocType: 'TRANSFER_ORDER',
        referenceDocNumber: order.transferNumber, actor, timestamp: date
      }).save({ session });
    }
    if (booksEnabled && value) {
      await postPurchaseMatch(orgId, {
        id, number: order.transferNumber, date, type: 'TransferDispatch',
        lines: [{ account: 'transit', debit: value }, { account: 'inventory', credit: value }]
      }, session);
    }
    order.status = 'In Transit';
    order.approvalStatus = 'Approved';
    order.dispatchDate = date;
    order.booksPosting = booksEnabled;
    order.dispatchedBy = actor.userId;
    return order.save({ session });
  });
}

type TransferReceiptLine = { lineId: string; quantity: number; serialNumbers?: string[] };

export async function receiveWarehouseTransfer(orgId: string, id: string, input: {
  requestId?: string; items?: TransferReceiptLine[];
}, actor: WarehouseActor) {
  const partial = input.items !== undefined;
  if (partial && (!Array.isArray(input.items) || !input.items.length || !/^[\w-]{1,100}$/.test(input.requestId || ''))) {
    throw receiptError('Select receipt lines and provide a request ID', 400);
  }
  const requested = new Map<string, TransferReceiptLine>();
  for (const line of input.items || []) {
    if (!line || typeof line.lineId !== 'string' || requested.has(line.lineId) ||
        !Number.isFinite(line.quantity) || line.quantity <= 0 || line.quantity !== roundQuantity(line.quantity)) {
      throw receiptError('Select each receipt line once with a valid quantity', 400);
    }
    requested.set(line.lineId, { ...line, serialNumbers: line.serialNumbers === undefined ? undefined : readSerialNumbers(line.serialNumbers) });
  }
  const fingerprint = JSON.stringify([...requested].sort(([a], [b]) => a.localeCompare(b)).map(([lineId, line]) =>
    [lineId, line.quantity, line.serialNumbers?.map(serialKey).sort() || []]));
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const order = await TransferOrder.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!order) throw receiptError('Transfer order not found', 404);
    const previous = order.receiptRequests?.find((request: { requestId: string }) => request.requestId === input.requestId);
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw receiptError('This request ID belongs to a different transfer receipt');
      return order;
    }
    if (order.status === 'Received' && !partial) return order;
    if (order.status !== 'In Transit' || !order.dispatchDate) throw receiptError('Dispatch the transfer before receipt');
    const warehouseId = String(order.toWarehouse);
    const warehouse = await activeTransferWarehouse(orgId, warehouseId, session);
    const lines: ITransferOrderItem[] = order.items;
    if ([...requested.keys()].some(key => !lines.some(line => String(line._id) === key))) {
      throw receiptError('Select a line on this transfer', 400);
    }
    const date = new Date();
    let value = 0;
    for (const line of lines) {
      const received = line.receivedQuantity || 0;
      const remaining = roundQuantity(line.quantity - received);
      const selection = requested.get(String(line._id));
      const quantity = partial ? selection?.quantity || 0 : remaining;
      if (!quantity) continue;
      if (quantity > remaining) throw receiptError('Receipt exceeds the outstanding transfer quantity');
      const item = await transferItem(orgId, line, session);
      const bin = line.toBin || '';
      let serialNumbers: string[] | undefined;
      if (item.trackingType === 'Serial') {
        assertActiveStorageBin(warehouse, bin);
        const alreadyReceived = new Set((line.receivedSerialNumbers || []).map(serialKey));
        serialNumbers = selectReceiptSerials(selection?.serialNumbers, quantity,
          (line.serialNumbers || []).filter(serial => !alreadyReceived.has(serialKey(serial))),
          'Serial is not outstanding on this transfer');
        const available = new Map((item.serialNumbers || []).filter(serial => serial.status === 'In Transit' &&
          serial.transferId === id).map(serial => [serialKey(serial.serialNo), serial]));
        for (const serialNo of serialNumbers) {
          const serial = available.get(serialKey(serialNo));
          if (!serial) throw receiptError('Serial custody is unavailable for ' + serialNo);
          serial.status = 'Available';
          serial.warehouse = warehouseId;
          serial.bin = bin;
          serial.transferId = undefined;
        }
        line.receivedSerialNumbers = [...(line.receivedSerialNumbers || []), ...serialNumbers];
      } else if (selection?.serialNumbers?.length || line.serialNumbers?.length) {
        throw receiptError('Reconcile the original transfer serials');
      } else if (bin) {
        assertActiveStorageBin(warehouse, bin);
      }
      if (item.trackingType === 'Batch' && line.batchNo) {
        item.batches ??= [];
        const batch = item.batches.find(entry => entry.status === 'Active' && entry.batchNo === line.batchNo &&
          entry.warehouse === warehouseId && (entry.bin || '') === bin);
        if (batch) batch.quantity = roundQuantity(batch.quantity + quantity);
        else item.batches.push({ batchNo: line.batchNo, warehouse: warehouseId, bin, quantity, status: 'Active', expiryDate: (line as any).batchExpiryDate, mfgDate: (line as any).batchMfgDate });
      }
      const transit = await InventoryCostLayer.findOne({ _id: line.transitCostLayerId, orgId, itemId: item._id, custody: 'Transit' }).session(session);
      if (!transit || Math.abs(transit.remainingQty - remaining) > 1e-8) throw receiptError('Reconcile the transfer carrying-cost source before receiving stock');
      const amount = quantity === remaining ? transit.remainingValueMinor : Math.round(transit.remainingValueMinor * quantity / remaining);
      transit.remainingQty = roundQuantity(transit.remainingQty - quantity); transit.remainingValueMinor -= amount; transit.revision++;
      await transit.save({ session });
      const cost = await new InventoryCostMovement({ orgId, itemId: item._id, sourceKey: id + ':' + String(line._id) + ':' + (input.requestId || 'full'), sourceType: 'TransferReceipt', sourceId: id,
        date, actorId: actor.userId, currency: transit.currency, method: item.valuationMethod || 'FIFO', quantity, valueMinor: amount,
        allocations: [{ layerId: transit._id, quantity, valueMinor: amount }], batchNumber: line.batchNo, serialNumbers }).save({ session });
      await recordInventoryCost(orgId, String(item._id), { key: 'transfer-receipt:' + id + ':' + String(line._id) + ':' + (input.requestId || 'full'), type: 'TransferReceipt', id, date, actorId: actor.userId || '' },
        { quantity, valueMinor: amount, warehouseId, batchNumber: line.batchNo, parentMovementId: String(cost._id), expiryDate: transit.expiryDate || undefined }, session);
      addToBin(item, warehouseId, warehouse.name, bin, quantity);
      if (line.dispatchedAmountMinor !== undefined) setItemStock(item, currentItemStock(item) + quantity);
      await item.save({ session });

      line.receivedAmountMinor = (line.receivedAmountMinor || 0) + amount;
      line.receivedQuantity = roundQuantity(received + quantity);
      value += amount;
      await new StockLedger({
        orgId, companyId: orgId, itemId: item._id, itemSku: item.sku, itemName: item.name, warehouseId,
        fromLocation: { type: 'TRANSFER', code: order.transferNumber }, toLocation: { type: 'STORAGE_BIN', code: bin || warehouseId },
        bucketFrom: 'IN_TRANSIT', bucketTo: 'ACTIVE_STORAGE_BINS', quantity, batchNumber: line.batchNo, serialNumbers,
        valuationRate: amount / 100 / quantity, totalValuation: amount / 100, costMovementId: cost._id, referenceDocType: 'TRANSFER_RECEIPT',
        referenceDocNumber: order.transferNumber, actor, timestamp: date
      }).save({ session });
    }
    if (order.booksPosting && value) {
      const journalId = createHash('sha256').update(id + '/' + (input.requestId || 'full')).digest('hex').slice(0, 24);
      await postPurchaseMatch(orgId, {
        id: journalId, number: order.transferNumber, date, type: 'TransferReceipt',
        lines: [{ account: 'inventory', debit: value }, { account: 'transit', credit: value }]
      }, session);
    }
    if (lines.every(line => (line.receivedQuantity || 0) >= line.quantity)) {
      order.status = 'Received';
      order.receivedDate = date;
      order.receivedBy = actor.userId;
    }
    if (input.requestId) {
      order.receiptRequests ??= [];
      order.receiptRequests.push({ requestId: input.requestId, fingerprint });
    }
    return order.save({ session });
  });
}


export async function reportTransferShortage(orgId: string, id: string, input: {
  requestId?: string; reason?: string; items?: { lineId: string; serialNumbers: string[] }[];
}, actor: WarehouseActor) {
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (!reason || reason.length > 500 || !/^[\w-]{1,100}$/.test(input.requestId || '') ||
      !Array.isArray(input.items) || !input.items.length || input.items.length > 200) {
    throw receiptError('Select missing serials and enter an exception reason', 400);
  }
  const requested = new Map<string, string[]>();
  for (const line of input.items) {
    if (!line || typeof line.lineId !== 'string' || requested.has(line.lineId)) throw receiptError('Select each transfer line once', 400);
    const serials = readSerialNumbers(line.serialNumbers);
    if (!serials.length) throw receiptError('Select at least one missing serial per line', 400);
    requested.set(line.lineId, serials);
  }
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const order = await TransferOrder.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!order) throw receiptError('Transfer order not found', 404);
    const reports = (order.shortageReports || []) as NonNullable<import('../models/TransferOrder').ITransferOrder['shortageReports']>;
    const replay = reports.find(report => report.requestId === input.requestId);
    if (replay) {
      if (replay.reason !== reason || replay.items.length !== requested.size || replay.items.some(line => {
        const keys = new Set((requested.get(line.lineId) || []).map(serialKey));
        return keys.size !== line.serialNumbers.length || line.serialNumbers.some(serial => !keys.has(serialKey(serial)));
      })) throw receiptError('This request ID belongs to a different shortage report');
      return order;
    }
    if (order.status !== 'In Transit' || !order.dispatchDate) throw receiptError('Only in-transit serials can be reported missing');
    const items = [...requested].map(([lineId, selection]) => {
      const line = (order.items as ITransferOrderItem[]).find(entry => String(entry._id) === lineId);
      if (!line) throw receiptError('Select a line on this transfer');
      const received = new Set((line.receivedSerialNumbers || []).map(serialKey));
      const alreadyReported = new Set(reports.flatMap(report => report.items.filter(entry => entry.lineId === lineId)
        .flatMap(entry => entry.serialNumbers.map(serialKey))));
      const outstanding = (line.serialNumbers || []).filter(serial => !received.has(serialKey(serial)) && !alreadyReported.has(serialKey(serial)));
      const serialNumbers = selectReceiptSerials(selection, selection.length, outstanding, 'Serial is received, already reported, or absent from this transfer');
      return { lineId, serialNumbers };
    });
    order.shortageReports = [...reports, { requestId: input.requestId!, reason, date: new Date(), actorId: actor.userId, items }];
    return order.save({ session });
  });
}
