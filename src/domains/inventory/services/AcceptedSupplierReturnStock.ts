import InventoryCostLayer from '../models/InventoryCostLayer';
import mongoose, { type ClientSession } from 'mongoose';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import InboundSerial from '../models/InboundSerial';
import Item, { type IItem } from '../models/Item';
import Putaway, { type IPutaway } from '../models/Putaway';
import type { ISupplierReturn, SupplierReturnLine } from '../models/SupplierReturn';
import type { ReceiptLine } from './PurchaseReceivingService';
import { getBilledReturnUsage } from '../../books/services/BilledSupplierReturnAccounting';
import { receiptError } from './receiptError';
import { serialKey } from './InboundSerialService';
import { getSupplierReturnBilling, remainingUnbilledForReturn } from '../../books/services/SupplierReturnAccounting';

export interface StoredReturnReceipt {
  _id: mongoose.Types.ObjectId;
  qcStatus?: string;
  status?: string;
  items?: ReceiptLine[];
  purchaseOrderId?: mongoose.Types.ObjectId | string;
  poNumber?: string;
  stockApplied?: boolean;
  accruedAt?: Date;
}

function getBalance(item: IItem, warehouseId: string, bin: string, batchNumber?: string) {
  const balance = item.warehouseStock?.find(entry => String(entry.warehouse) === warehouseId && entry.bin === bin);
  const batch = item.batches?.find(entry => entry.batchNo === batchNumber && entry.warehouse === warehouseId &&
    entry.bin === bin && entry.status === 'Active');
  const canonical = item.$isDefault('stock') ? undefined : item.stock;
  const total = canonical ?? item.stockOnHand ?? item.stockQuantity ?? item.currentStock ?? 0;
  const available = Math.min(total, (balance?.stockOnHand || 0) - (balance?.committedStock || 0),
    item.trackingType === 'Batch' ? (batch?.quantity || 0) - (batch?.committedQuantity || 0) : Infinity);
  return { balance, batch, total, available };
}

function availableSerials(item: IItem, warehouseId: string, bin: string, serials: string[]) {
  const available = new Set((item.serialNumbers || []).filter(entry =>
    entry?.status === 'Available' && entry.warehouse === warehouseId && entry.bin === bin && typeof entry.serialNo === 'string'
  ).map(entry => serialKey(entry.serialNo)));
  return serials.filter(serial => available.has(serialKey(serial)));
}

export async function getStoredReturnSources(orgId: string, receipt: StoredReturnReceipt,
  returns: ISupplierReturn[], session?: ClientSession, billId?: string) {
  if (receipt.stockApplied !== false || !['QC Passed', 'QC Partial'].includes(receipt.qcStatus || '') ||
      ['Cancelled', 'Void'].includes(receipt.status || '') || !receipt.poNumber ||
      !mongoose.isValidObjectId(receipt.purchaseOrderId)) return [];

  const putaways: IPutaway[] = await Putaway.find({
    ...buildTenantFilter(orgId), purchaseReceive: receipt._id, status: 'Put Away Completed'
  }).session(session ?? null);
  if (!putaways.length) return [];
  const sourceCosts = await InventoryCostLayer.find({ orgId, sourceKey: { $in: putaways.map(task => 'putaway:' + String(task._id)) } }).session(session ?? null);
  const costQuantity = new Map(sourceCosts.map(layer => [layer.sourceKey, layer.remainingQty]));
  const billing = billId ? undefined : await getSupplierReturnBilling(orgId, String(receipt.purchaseOrderId), receipt.poNumber, session);
  const invoiced = billId ? await getBilledReturnUsage(orgId, billId, String(receipt.purchaseOrderId), String(receipt._id), session) : undefined;
  const items: IItem[] = await Item.find({
    ...buildTenantFilter(orgId),
    _id: { $in: [...new Set(putaways.filter(task => task.item && mongoose.isValidObjectId(task.item)).map(task => task.item))] }
  }).session(session ?? null);
  const byItem = new Map(items.map(item => [String(item._id), item]));
  const receiptLines = new Map((receipt.items || []).map(line => [line.lineId, line]));
  const byPutaway = new Map<string, { quantity: number; serials: Set<string> }>();
  const pendingByLine = new Map<string, number>();
  for (const record of returns) {
    if (record.source !== 'Accepted Stock' || record.status === 'Cancelled') continue;
    for (const line of record.items) {
      if (!line.putawayId) continue;
      const used = byPutaway.get(line.putawayId) || { quantity: 0, serials: new Set<string>() };
      used.quantity += line.quantity;
      for (const serial of line.serialNumbers || []) used.serials.add(serialKey(serial));
      byPutaway.set(line.putawayId, used);
      if (record.status === 'Ready to Dispatch' && (record.billId || undefined) === billId) {
        pendingByLine.set(line.receiptLineId, (pendingByLine.get(line.receiptLineId) || 0) + line.quantity);
      }
    }
  }
  return putaways.flatMap(task => {
    const line = task.receiptLineId ? receiptLines.get(task.receiptLineId) : undefined;
    const item = byItem.get(String(task.item));
    if (!line || !item || line.itemId !== String(item._id) || !task.warehouseId || !task.targetBin) return [];
    const putawayId = String(task._id);
    const warehouseId = String(task.warehouseId);
    const used = byPutaway.get(putawayId);
    const serials = task.serialNumbers || [];
    if (Boolean(serials.length) !== (item.trackingType === 'Serial') ||
        (item.trackingType === 'Batch' && !task.batchNumber)) return [];
    const balanceForReturn = billing ? remainingUnbilledForReturn(line, billing) : invoiced?.remaining.get(line.lineId)?.quantity || 0;
    const creditable = Math.max(0, balanceForReturn - (pendingByLine.get(line.lineId) || 0));
    const availableSerialNumbers = serials.length
      ? availableSerials(item, warehouseId, task.targetBin, serials.filter(serial => !used?.serials.has(serialKey(serial))))
      : undefined;
    const stock = getBalance(item, warehouseId, task.targetBin, task.batchNumber);
    const amount = Math.max(0, Math.min(task.quantity - (used?.quantity || 0), creditable, stock.available, costQuantity.get('putaway:' + putawayId) || 0,
      availableSerialNumbers?.length ?? Infinity));
    return [{
      ...line, putawayId, putawayNumber: task.putawayNumber, warehouseId, bin: task.targetBin,
      warehouseName: stock.balance?.warehouseName, batchNumber: task.batchNumber, creditable,
      available: availableSerialNumbers ? Math.floor(amount) : Number(amount.toFixed(9)), availableSerialNumbers
    }];
  });
}

export async function deductReturnedStock(orgId: string, receiptId: string, line: SupplierReturnLine, session: ClientSession, source: { id: string; date: Date; actorId: string }) {
  const { warehouseId, bin, itemId, quantity, serialNumbers = [] } = line;
  if (!warehouseId || !bin) throw receiptError('Reconcile the source bin before dispatch');
  const item: IItem | null = await Item.findOne(scopedIdFilter(itemId, orgId)).session(session);
  if (!item) throw receiptError('The returned item is unavailable');
  const { balance, batch, total, available } = getBalance(item, warehouseId, bin, line.batchNumber);
  if (!balance || quantity - available > 1e-10 || Boolean(serialNumbers.length) !== (item.trackingType === 'Serial')) {
    throw receiptError('The source bin no longer has sufficient uncommitted stock for ' + line.name);
  }
  if (serialNumbers.length) {
    if (availableSerials(item, warehouseId, bin, serialNumbers).length !== serialNumbers.length) {
      throw receiptError('One or more serials are no longer available in the source bin');
    }
    const keys = new Set(serialNumbers.map(serialKey));
    const released = await InboundSerial.deleteMany({
      orgId, itemId, purchaseReceiveId: receiptId, receiptLineId: line.receiptLineId,
      serialKey: { $in: [...keys] }, status: 'Stored'
    }, { session });
    if (released.deletedCount !== keys.size) throw receiptError('The serial custody does not match the original GRN');
    item.serialNumbers = item.serialNumbers!.filter(entry => typeof entry?.serialNo !== 'string' || !keys.has(serialKey(entry.serialNo)));
  }
  const remaining = (value: number) => Math.max(0, Number((value - quantity).toFixed(9)));
  if (item.trackingType === 'Batch' && batch) batch.quantity = remaining(batch.quantity);
  balance.stockOnHand = remaining(balance.stockOnHand);
  balance.availableStock = Math.max(0, balance.stockOnHand - (balance.committedStock || 0));
  item.stock = item.stockOnHand = item.stockQuantity = item.currentStock = remaining(total);
  const cost = await consumeInventoryCost(orgId, itemId, {
    key: 'supplier-return:' + source.id + ':' + line.putawayId + ':' + line.receiptLineId,
    type: 'SupplierReturn', id: source.id, date: source.date, actorId: source.actorId
  }, { quantity, physicalStockBefore: total, batchNumber: line.batchNumber, receiptPutawayId: line.putawayId }, session);
  line.carryingCostMinor = cost.valueMinor;
  line.costMovementId = String(cost._id);
  await item.save({ session });
}
import { consumeInventoryCost } from './InventoryCostService';
