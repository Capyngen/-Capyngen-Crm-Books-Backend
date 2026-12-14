import mongoose, { type ClientSession } from 'mongoose';
import InventoryAdjustment from '../models/InventoryAdjustment';
import Item, { type IItem } from '../models/Item';
import InventoryCostLayer from '../models/InventoryCostLayer';
import StockLedger from '../models/StockLedger';
import InboundSerial from '../models/InboundSerial';
import CycleCount from '../models/CycleCount';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from '../../books/services/accountingState';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { LedgerService } from '../../books/services/ledgerService';
import { planInventoryCost, type CostLayerPosition } from './CostLayerPlan';
import { consumeInventoryCost, recordInventoryCost } from './InventoryCostService';
import { activeTransferWarehouse, assertActiveStorageBin, binStock, addToBin, currentItemStock, setItemStock } from './WarehouseTransferService';
import { addSerialsToItem, readSerialNumbers, serialKey } from './InboundSerialService';
interface Actor { userId: string; name: string; role: string }
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export async function priceAdjustmentLines(orgId: string, input: any, session?: ClientSession, draft = false) {
  if (!orgId || !Array.isArray(input.items) || !input.items.length || input.items.length > 200 || !['quantity', 'value'].includes(input.mode || 'quantity')) throw fail('Enter actual adjustment lines and mode', 400);
  const rows = [], seen = new Set<string>();
  const projectedLayers = new Map<string, CostLayerPosition[]>();
  const projectedStock = new Map<string, number>();
  for (const raw of input.items) {
    const itemId = String(raw.item?._id || raw.item || ''), warehouseId = String(raw.warehouse?._id || raw.warehouse || input.warehouseId || ''), bin = String(raw.bin || '').trim();
    const item: IItem | null = await Item.findOne(scopedIdFilter(itemId, orgId)).session(session || null);
    if (!item || item.type !== 'goods') throw fail('Select an actual stock item', 404);
    const warehouse = await activeTransferWarehouse(orgId, warehouseId, session); assertActiveStorageBin(warehouse, bin);
    const key = input.mode === 'value' ? 'layer:' + String(raw.costLayerId) : [itemId, warehouseId, bin, raw.batchNumber || ''].join(':');
    if (seen.has(key)) throw fail('Select each item/location/batch once', 400); seen.add(key);
    const quantity = input.mode === 'value' ? 0 : raw.quantityAdjusted;
    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || (input.mode !== 'value' && (!quantity || Math.abs(quantity - Number(quantity.toFixed(9))) > 1e-10))) throw fail('Enter an explicit nonzero physical quantity adjustment', 400);
    const layers = await InventoryCostLayer.find({ orgId, itemId, remainingQty: { $gt: 0 }, custody: { $nin: ['Transit', 'Quarantine'] } }).session(session || null);
    let positions = projectedLayers.get(itemId);
    if (!positions) {
      positions = layers.map(layer => ({ id: String(layer._id), date: layer.date, quantity: layer.quantity, remainingQty: layer.remainingQty, remainingValueMinor: layer.remainingValueMinor, batchNumber: layer.batchNumber || undefined, expiryDate: layer.expiryDate || undefined }));
      projectedLayers.set(itemId, positions);
    }
    const stockBefore = projectedStock.get(itemId) ?? currentItemStock(item);
    let valueMinor: number;
    if (input.mode === 'value') {
      const layer = layers.find(row => String(row._id) === String(raw.costLayerId)); valueMinor = Math.round(raw.valueAdjusted * 100);
      if (!layer || typeof raw.valueAdjusted !== 'number' || !Number.isSafeInteger(valueMinor) || !valueMinor || layer.remainingValueMinor + valueMinor < 0) throw fail('Select an actual layer and reviewed signed value change', 400);
      const ceiling = layer.valuationCeilingMinor ?? layer.remainingValueMinor;
      if (valueMinor > 0 && layer.remainingValueMinor + valueMinor > ceiling) throw fail('A write-down recovery cannot exceed original cost; additional costs require source-backed landed costs');
    } else if (quantity < 0) {
      const plan = planInventoryCost(positions, -quantity, item.valuationMethod || 'FIFO', raw.batchNumber);
      projectedLayers.set(itemId, plan.positions);
      valueMinor = -plan.issueValueMinor;
    } else {
      valueMinor = Math.round(raw.valueAdjusted * 100);
      if (!draft && (typeof raw.valueAdjusted !== 'number' || !Number.isSafeInteger(valueMinor) || valueMinor < 0 || Math.abs(raw.valueAdjusted * 100 - valueMinor) > 1e-6)) throw fail('Enter explicit actual incoming carrying value, including zero for free stock', 400);
      if (draft && (!Number.isSafeInteger(valueMinor) || valueMinor < 0 || Math.abs(raw.valueAdjusted * 100 - valueMinor) > 1e-6)) valueMinor = 0;
    }
    if (!draft && (quantity > 0 || input.mode === 'value') && (raw.costReviewed !== true || typeof raw.costEvidence !== 'string' || !raw.costEvidence.trim())) throw fail('Review actual carrying value and its evidence before posting');
    if (quantity > 0) positions.push({ id: 'preview:' + rows.length, date: new Date(), quantity, remainingQty: quantity, remainingValueMinor: valueMinor, batchNumber: raw.batchNumber, expiryDate: raw.expiryDate ? new Date(raw.expiryDate) : undefined });
    projectedStock.set(itemId, Number((stockBefore + quantity).toFixed(9)));
    rows.push({ item: item._id, warehouse: warehouse._id, bin, quantityAdjusted: quantity, valueAdjusted: valueMinor / 100, expectedValueMinor: valueMinor,
      costReviewed: raw.costReviewed === true, costEvidence: raw.costEvidence, batchNumber: raw.batchNumber, serialNumbers: readSerialNumbers(raw.serialNumbers || []),
      expiryDate: raw.expiryDate, manufacturingDate: raw.manufacturingDate, costLayerId: raw.costLayerId, currentStock: stockBefore });
  }
  return { items: rows, totalValue: rows.reduce((sum, row) => sum + Math.abs(row.expectedValueMinor), 0) / 100 };
}

export async function postInventoryAdjustment(orgId: string, id: string, actor: Actor, options: { session?: ClientSession; booksEnabled?: boolean } = {}) {
  if (!orgId || !actor.userId) throw fail('Verified adjustment actor is required', 401);
  const execute = async (session: ClientSession) => {
    await lockAccountingState(orgId, session);
    const doc = await InventoryAdjustment.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!doc) throw fail('Adjustment not found', 404);
    if (doc.status === 'Adjusted') return doc;
    if (doc.status !== 'Draft' || doc.approvalStatus === 'Rejected') throw fail('Only an eligible approved draft can post');
    const count = await CycleCount.findOne({ orgId, adjustmentId: doc._id }).session(session);
    if (count) for (const line of doc.items as any[]) {
      const original = count.lines.find((row: any) => String(row.item) === String(line.item) && row.bin === line.bin);
      const item: IItem | null = await Item.findOne(scopedIdFilter(String(line.item), orgId)).session(session);
      if (!original || !item || Math.abs((binStock(item, String(line.warehouse), line.bin)?.stockOnHand || 0) - original.systemQuantity) > 1e-8) throw fail('Stock changed since the cycle count snapshot; record a fresh physical count before posting');
    }
    const priced = await priceAdjustmentLines(orgId, doc.toObject(), session);
    if (Math.round(priced.totalValue * 100) !== Math.round((doc.totalValue || 0) * 100)) throw fail('Actual cost changed after review; reject/refresh this adjustment');
    const date = new Date(); let debit = 0, credit = 0;
    for (const [index, line] of priced.items.entries()) {
      const item: IItem | null = await Item.findOne(scopedIdFilter(String(line.item), orgId)).session(session);
      if (!item) throw fail('Adjustment item is unavailable');
      if (line.expiryDate && !Number.isFinite(+new Date(line.expiryDate))) throw fail('Enter a valid batch expiry date', 400);
      const quantity = line.quantityAdjusted, warehouseId = String(line.warehouse);
      let amount = line.expectedValueMinor, movementId: mongoose.Types.ObjectId | undefined, layerId = line.costLayerId;
      if (doc.mode === 'value') {
        const layer = await InventoryCostLayer.findOne({ _id: layerId, orgId, itemId: item._id }).session(session);
        if (!layer || layer.remainingValueMinor + amount < 0) throw fail('Target carrying value changed');
        (doc.items[index] as any).valueBefore = layer.remainingValueMinor; (doc.items[index] as any).quantityBefore = layer.remainingQty;
        if (amount < 0 && layer.valuationCeilingMinor == null) layer.valuationCeilingMinor = layer.remainingValueMinor;
        layer.remainingValueMinor += amount; layer.revision++; layer.costAdjustments.push({ correctionId: id, valueMinor: amount, kind: 'Valuation' }); await layer.save({ session });
      } else {
        if (item.trackingType === 'Serial') {
          if (!Number.isSafeInteger(Math.abs(quantity)) || line.serialNumbers.length !== Math.abs(quantity)) throw fail('Select one actual serial per adjusted unit');
          if (quantity < 0) for (const serialNo of line.serialNumbers) {
            const serial = item.serialNumbers?.find(row => serialKey(row.serialNo) === serialKey(serialNo) && row.status === 'Available' && row.warehouse === warehouseId && row.bin === line.bin);
            if (!serial) throw fail('Deficit serial is not available in this bin'); serial.status = 'Damaged';
          } else {
            const keys = new Set(line.serialNumbers.map(serialKey));
            if (item.serialNumbers?.some(row => keys.has(serialKey(row.serialNo))) || await InboundSerial.exists({ orgId, itemId: String(item._id), serialKey: { $in: [...keys] } }).session(session)) throw fail('Incoming adjustment serial already exists');
            addSerialsToItem(item, line.serialNumbers, warehouseId, line.bin, date);
          }
        }
        if (item.trackingType === 'Batch') {
          if (!line.batchNumber) throw fail('Record the actual adjusted batch');
          const batch = item.batches?.find(row => row.batchNo === line.batchNumber && row.warehouse === warehouseId && row.bin === line.bin);
          if (quantity < 0) { if (!batch || batch.status !== 'Active' || batch.quantity - (batch.committedQuantity || 0) < -quantity) throw fail('Batch has insufficient available stock'); batch.quantity += quantity; }
          else if (batch) { if ((batch.expiryDate || '') !== (line.expiryDate || '') || batch.status !== 'Active') throw fail('Existing batch expiry/custody differs'); batch.quantity += quantity; }
          else { item.batches ??= []; item.batches.push({ batchNo: line.batchNumber, warehouse: warehouseId, bin: line.bin, quantity, expiryDate: line.expiryDate, mfgDate: line.manufacturingDate, status: 'Active' }); }
        }
        if (quantity < 0) {
          const balance = binStock(item, warehouseId, line.bin), stock = currentItemStock(item);
          if (!balance || balance.stockOnHand - balance.committedStock < -quantity || stock < -quantity) throw fail('Adjustment exceeds actual available bin stock');
          const movement = await consumeInventoryCost(orgId, String(item._id), { key: 'adjustment:' + id + ':' + index, type: 'StockAdjustment', id, date, actorId: actor.userId },
            { quantity: -quantity, physicalStockBefore: stock, batchNumber: line.batchNumber, serialNumbers: line.serialNumbers }, session);
          amount = -movement.valueMinor;
          if (amount !== line.expectedValueMinor) throw fail('Cost position changed after approval; refresh this adjustment');
          movementId = movement._id; balance.stockOnHand += quantity; balance.availableStock = balance.stockOnHand - balance.committedStock;
        } else {
          const layer = await recordInventoryCost(orgId, String(item._id), { key: 'adjustment:' + id + ':' + index, type: 'StockAdjustment', id, date, actorId: actor.userId },
            { quantity, valueMinor: amount, warehouseId, batchNumber: line.batchNumber, expiryDate: line.expiryDate ? new Date(line.expiryDate) : undefined }, session);
          layerId = String(layer._id); addToBin(item, warehouseId, '', line.bin, quantity);
        }
        setItemStock(item, currentItemStock(item) + quantity); await item.save({ session });
        await new StockLedger({ orgId, companyId: orgId, itemId: item._id, itemName: item.name, itemSku: item.sku, warehouseId,
          fromLocation: { type: quantity < 0 ? 'STORAGE_BIN' : 'COUNT_RECONCILIATION', code: quantity < 0 ? line.bin : doc.referenceNumber },
          toLocation: { type: quantity < 0 ? 'COUNT_RECONCILIATION' : 'STORAGE_BIN', code: quantity < 0 ? doc.referenceNumber : line.bin },
          bucketFrom: quantity < 0 ? 'ACTIVE_STORAGE_BINS' : 'COUNT_SURPLUS', bucketTo: quantity < 0 ? 'COUNT_DEFICIT' : 'ACTIVE_STORAGE_BINS',
          quantity: Math.abs(quantity), valuationRate: Math.abs(amount) / 100 / Math.abs(quantity), totalValuation: Math.abs(amount) / 100, costMovementId: movementId,
          referenceDocType: 'ADJUSTMENT', referenceDocNumber: doc.referenceNumber, serialNumbers: line.serialNumbers, batchNumber: line.batchNumber, actor, timestamp: date }).save({ session });
      }
      const saved = doc.items[index] as any; saved.currentStock = line.currentStock; saved.newStock = currentItemStock(item); saved.valueAdjusted = amount / 100;
      saved.unitCost = quantity ? Math.abs(amount) / 100 / Math.abs(quantity) : 0; saved.costMovementId = movementId; saved.costLayerId = layerId;
      if (amount > 0) debit += amount; else credit -= amount;
    }
    if (options.booksEnabled && (debit || credit)) {
      const accounts = await ChartOfAccount.find({ orgId, status: 'Active', accountType: { $in: ['Expense', 'Cost of Goods Sold', 'Equity'] }, $or: [{ _id: mongoose.isValidObjectId(doc.account) ? doc.account : null }, { accountName: doc.account }] }).session(session);
      if (accounts.length !== 1) throw fail('Select one actual active adjustment offset account');
      let inventory = await ChartOfAccount.findOne({ orgId, status: 'Active', systemAccountType: 'Inventory Asset' }).session(session);
      if (!inventory) inventory = await new ChartOfAccount({ orgId, accountName: 'Inventory Asset', accountType: 'Stock Asset', systemAccountType: 'Inventory Asset', isSystemAccount: true }).save({ session });
      const posting = await LedgerService.postTransaction(orgId, id, 'InventoryAdjustment', date, [{ accountId: String(inventory._id), debit: debit / 100, credit: 0 }, { accountId: String(inventory._id), debit: 0, credit: credit / 100 }, { accountId: String(accounts[0]._id), debit: credit / 100, credit: 0 }, { accountId: String(accounts[0]._id), debit: 0, credit: debit / 100 }], { session });
      doc.set('postingId', posting._id); doc.set('accountingStatus', 'Posted');
    } else doc.set('accountingStatus', 'Pending');
    doc.status = 'Adjusted'; doc.approvalStatus = 'Approved'; await doc.save({ session });
    await CycleCount.updateMany({ orgId, adjustmentId: doc._id, status: 'Under Review' }, { $set: { status: 'Reconciled', reconciledAt: date, reconciledBy: actor.userId } }, { session });
    return doc;
  };
  return options.session ? execute(options.session) : mongoose.connection.transaction(execute);
}
