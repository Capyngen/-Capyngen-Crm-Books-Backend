import { operationalChargeBudget } from './InventoryChargeSourceService';
import { CurrencyService } from '../../books/services/currencyService';
import { readSerialNumbers, serialKey, addSerialsToItem } from './InboundSerialService';
import InboundSerial from '../models/InboundSerial';
import { isBatchAvailable } from './batchAvailability';
import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import Item, { type IItem } from '../models/Item';
import StockLedger from '../models/StockLedger';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from '../../books/services/accountingState';
import { consumeInventoryCost, recordInventoryCost } from './InventoryCostService';
import { activeTransferWarehouse, assertActiveStorageBin, binStock, addToBin, currentItemStock, setItemStock } from './WarehouseTransferService';

export class InventoryBOMService {
  static async assembleKit(kitItemId: string | string[] | mongoose.Types.ObjectId, quantity: number, meta?: {
    orgId?: string; referenceDocNumber?: string; requestId?: string; scrapQuantity?: number;
    sourceWarehouseId?: string; sourceBin?: string; targetWarehouseId?: string; targetBin?: string;
    overheads?: { chargeSourceId: string; amount: number }[];
    componentPicks?: { itemId: string; quantity: number; batchNumber?: string; serialNumbers?: string[] }[];
    outputSerialNumbers?: string[]; outputBatch?: { batchNumber: string; expiryDate?: string; manufacturingDate?: string };
    actor?: { userId?: string; name?: string; role?: string }; session?: ClientSession;
  }) {
    const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
    const orgId = meta?.orgId, actorId = meta?.actor?.userId, requestId = meta?.requestId;
    const scrap = meta?.scrapQuantity ?? 0;
    if (!orgId || !actorId || !requestId || requestId.length > 200) throw fail('Verified workspace, actor and stable assembly request ID are required');
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(scrap) || scrap < 0 || scrap >= quantity || Math.abs(quantity - Number(quantity.toFixed(9))) > 1e-10) throw fail('Enter actual production quantity and scrap below total produced quantity');
    if ((meta.componentPicks !== undefined && (!Array.isArray(meta.componentPicks) || meta.componentPicks.length > 1000 || meta.componentPicks.some(pick => !pick || typeof pick.itemId !== 'string' || typeof pick.quantity !== 'number' || !Number.isFinite(pick.quantity) || pick.quantity <= 0 || Math.abs(pick.quantity - Number(pick.quantity.toFixed(9))) > 1e-10)))) throw fail('Provide valid actual component pick quantities');
    if (meta.overheads !== undefined && (!Array.isArray(meta.overheads) || meta.overheads.length > 200 || meta.overheads.some(charge => !charge || typeof charge.amount !== 'number' || !Number.isFinite(charge.amount)))) throw fail('Provide actual production charge amounts');
    if (meta.outputBatch !== undefined && (!meta.outputBatch || typeof meta.outputBatch !== 'object' || typeof meta.outputBatch.batchNumber !== 'string')) throw fail('Provide the actual output batch');
    if (Math.abs(scrap - Number(scrap.toFixed(9))) > 1e-10) throw fail('Scrap quantity supports at most nine decimal places');
    const fingerprint = createHash('sha256').update(JSON.stringify([String(kitItemId), quantity, scrap, meta.sourceWarehouseId, meta.sourceBin, meta.targetWarehouseId, meta.targetBin, meta.componentPicks || [], meta.outputSerialNumbers || [], meta.outputBatch || null, meta.overheads || []])).digest('hex');
    const execute = async (session: ClientSession) => {
      await lockAccountingState(orgId, session);
      const id = new mongoose.Types.ObjectId(createHash('sha256').update(orgId + ':assembly:' + requestId).digest('hex').slice(0, 24));
      const previous = await mongoose.connection.collection('inventoryassemblies').findOne({ _id: id, orgId }, { session });
      if (previous) { if (previous.fingerprint !== fingerprint) throw fail('Assembly request ID belongs to different production details'); return previous; }
      const kit: IItem | null = await Item.findOne(scopedIdFilter(String(kitItemId), orgId)).session(session);
      if (!kit?.bom?.length || kit.type !== 'goods' || kit.isActive === false) throw fail('Select an active finished good with actual BOM components');
      const goodQuantity = Number((quantity - scrap).toFixed(9));
      const outputSerials = kit.trackingType === 'Serial' ? readSerialNumbers(meta.outputSerialNumbers) : [];
      const outputBatch = kit.trackingType === 'Batch' ? meta.outputBatch : undefined;
      if (kit.trackingType === 'Serial' && (!Number.isSafeInteger(goodQuantity) || outputSerials.length !== goodQuantity)) throw fail('Provide one actual output serial per good finished unit');
      if (kit.trackingType === 'Batch' && (!outputBatch?.batchNumber?.trim() || outputBatch.batchNumber.length > 150)) throw fail('Record the actual output batch number');
      for (const value of [outputBatch?.expiryDate, outputBatch?.manufacturingDate]) if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+new Date(value)))) throw fail('Enter valid output batch dates');
      if (outputBatch?.expiryDate && outputBatch.manufacturingDate && outputBatch.expiryDate < outputBatch.manufacturingDate) throw fail('Output expiry cannot precede manufacturing date');
      if (outputSerials.length) {
        const keys = new Set(outputSerials.map(serialKey));
        if (kit.serialNumbers?.some(row => keys.has(serialKey(row.serialNo))) || await InboundSerial.exists({ orgId, itemId: String(kit._id), serialKey: { $in: [...keys] } }).session(session)) throw fail('An output serial is already registered or pending receipt');
      }
      const source = await activeTransferWarehouse(orgId, meta.sourceWarehouseId || '', session);
      const target = await activeTransferWarehouse(orgId, meta.targetWarehouseId || '', session);
      const sourceBin = meta.sourceBin || '', targetBin = meta.targetBin || '';
      assertActiveStorageBin(source, sourceBin); assertActiveStorageBin(target, targetBin);
      const date = new Date(), reference = meta.referenceDocNumber || 'ASM-' + String(id).slice(-12).toUpperCase();
      const currency = await CurrencyService.getBaseCurrency(orgId);
      const overheads = [], chargeIds = new Set<string>();
      let laborOverheadValueMinor = 0;
      for (const charge of meta.overheads || []) {
        const valueMinor = Math.round(charge.amount * 100);
        if (!mongoose.isValidObjectId(charge.chargeSourceId) || chargeIds.has(charge.chargeSourceId) || !Number.isSafeInteger(valueMinor) || valueMinor <= 0 || Math.abs(charge.amount * 100 - valueMinor) > 1e-6) throw fail('Select each actual production charge source once with a positive two-decimal amount');
        chargeIds.add(charge.chargeSourceId);
        if (await operationalChargeBudget(orgId, charge.chargeSourceId, currency, date, session) < valueMinor) throw fail('Production charge exceeds its actual unallocated source amount');
        overheads.push({ chargeSourceId: charge.chargeSourceId, valueMinor }); laborOverheadValueMinor += valueMinor;
      }
      const componentIds = new Set<string>(), consumptions = [];
      let materialValueMinor = 0;
      for (const component of kit.bom) {
        const componentId = String(component.itemId);
        if (componentId === String(kit._id) || componentIds.has(componentId)) throw fail('Reconcile duplicate or self-referencing BOM components');
        componentIds.add(componentId);
        const item: IItem | null = await Item.findOne(scopedIdFilter(componentId, orgId)).session(session);
        if (!item || item.type !== 'goods' || item.isActive === false) throw fail('Select active stock components');
        const wastage = component.wastagePercent || 0;
        if (!Number.isFinite(component.quantity) || component.quantity <= 0 || !Number.isFinite(wastage) || wastage < 0 || wastage > 100) throw fail('Reconcile BOM consumption quantities and wastage');
        const required = Number((component.quantity * quantity * (1 + wastage / 100)).toFixed(9));
        const balance = binStock(item, String(source._id), sourceBin), stock = currentItemStock(item);
        if (!balance || required > Math.min(stock, balance.stockOnHand - balance.committedStock) + 1e-9) throw fail('Insufficient available component stock in the selected source bin: ' + item.name);
        const picks = (meta.componentPicks || []).filter(pick => pick.itemId === componentId);
        const tracked = item.trackingType === 'Serial' || item.trackingType === 'Batch';
        const selected = tracked ? picks : [{ itemId: componentId, quantity: required }];
        if (!selected.length || selected.some(pick => !Number.isFinite(pick.quantity) || pick.quantity <= 0) || Math.abs(selected.reduce((sum, pick) => sum + pick.quantity, 0) - required) > 1e-9) throw fail('Record exact actual component pick quantities for ' + item.name);
        for (const [pickIndex, pick] of selected.entries()) {
          const serials = item.trackingType === 'Serial' ? readSerialNumbers('serialNumbers' in pick ? pick.serialNumbers : []) : [];
          if (item.trackingType === 'Serial') {
            if (!Number.isSafeInteger(pick.quantity) || serials.length !== pick.quantity) throw fail('Select one available component serial per consumed unit');
            for (const serialNo of serials) {
              const serial = item.serialNumbers?.find(row => serialKey(row.serialNo) === serialKey(serialNo) && row.status === 'Available' && row.warehouse === String(source._id) && (row.bin || '') === sourceBin);
              if (!serial) throw fail('Component serial is not available in the source bin: ' + serialNo);
              serial.status = 'Consumed'; serial.productionId = String(id);
            }
          }
          const batchNumber = 'batchNumber' in pick ? pick.batchNumber : undefined;
          if (item.trackingType === 'Batch') {
            const batch = item.batches?.find(row => row.batchNo === batchNumber && row.warehouse === String(source._id) && (row.bin || '') === sourceBin && isBatchAvailable(row));
            if (!batch || batch.quantity - (batch.committedQuantity || 0) < pick.quantity) throw fail('Select a valid available component batch with sufficient uncommitted stock');
            batch.quantity = Number((batch.quantity - pick.quantity).toFixed(9));
          }
          const physicalBefore = currentItemStock(item);
          const movement = await consumeInventoryCost(orgId, componentId, { key: 'assembly:' + id + ':' + componentId + ':' + pickIndex, type: 'ProductionConsumption', id: String(id), date, actorId },
            { quantity: pick.quantity, physicalStockBefore: physicalBefore, batchNumber, serialNumbers: serials }, session);
          balance.stockOnHand = Number((balance.stockOnHand - pick.quantity).toFixed(9)); balance.availableStock = balance.stockOnHand - balance.committedStock;
          setItemStock(item, physicalBefore - pick.quantity); await item.save({ session });
          materialValueMinor += movement.valueMinor;
          consumptions.push({ itemId: componentId, quantity: pick.quantity, valueMinor: movement.valueMinor, movementId: String(movement._id), batchNumber, serialNumbers: serials });
          await new StockLedger({ orgId, companyId: orgId, itemId: item._id, itemName: item.name, itemSku: item.sku, warehouseId: String(source._id),
            fromLocation: { type: 'STORAGE_BIN', code: sourceBin }, toLocation: { type: 'PRODUCTION', code: reference }, bucketFrom: 'ACTIVE_STORAGE_BINS', bucketTo: 'PRODUCTION_CONSUMPTION',
            quantity: pick.quantity, valuationRate: movement.valueMinor / 100 / pick.quantity, totalValuation: movement.valueMinor / 100, costMovementId: movement._id, batchNumber, serialNumbers: serials,
            referenceDocType: 'WORK_ORDER', referenceDocNumber: reference, actor: meta.actor, timestamp: date }).save({ session });
        }
      }
      if (!Number.isSafeInteger(materialValueMinor)) throw fail('Production carrying cost exceeds the supported range');
      const scrapValueMinor = Math.round((materialValueMinor + laborOverheadValueMinor) * scrap / quantity), finishedValueMinor = materialValueMinor + laborOverheadValueMinor - scrapValueMinor;
      const layer = await recordInventoryCost(orgId, String(kit._id), { key: 'assembly:' + id, type: 'ProductionOutput', id: String(id), date, actorId },
        { quantity: goodQuantity, valueMinor: finishedValueMinor, warehouseId: String(target._id), batchNumber: outputBatch?.batchNumber.trim(), expiryDate: outputBatch?.expiryDate ? new Date(outputBatch.expiryDate) : undefined }, session);
      if (outputSerials.length) addSerialsToItem(kit, outputSerials, String(target._id), targetBin, date);
      if (outputBatch) {
        const same = kit.batches?.find(row => row.batchNo === outputBatch.batchNumber.trim() && row.warehouse === String(target._id) && (row.bin || '') === targetBin);
        if (same) { if ((same.expiryDate || '') !== (outputBatch.expiryDate || '') || (same.mfgDate || '') !== (outputBatch.manufacturingDate || '') || same.status !== 'Active') throw fail('Existing output batch has different dates or custody'); same.quantity += goodQuantity; }
        else { kit.batches ??= []; kit.batches.push({ batchNo: outputBatch.batchNumber.trim(), warehouse: String(target._id), bin: targetBin, quantity: goodQuantity, status: 'Active', expiryDate: outputBatch.expiryDate, mfgDate: outputBatch.manufacturingDate }); }
      }
      addToBin(kit, String(target._id), target.name, targetBin, goodQuantity); setItemStock(kit, currentItemStock(kit) + goodQuantity); await kit.save({ session });
      await new StockLedger({ orgId, companyId: orgId, itemId: kit._id, itemName: kit.name, itemSku: kit.sku, warehouseId: String(target._id),
        fromLocation: { type: 'PRODUCTION', code: reference }, toLocation: { type: 'STORAGE_BIN', code: targetBin }, bucketFrom: 'PRODUCTION_OUTPUT', bucketTo: 'ACTIVE_STORAGE_BINS',
        quantity: goodQuantity, valuationRate: finishedValueMinor / 100 / goodQuantity, totalValuation: finishedValueMinor / 100,
        batchNumber: outputBatch?.batchNumber, serialNumbers: outputSerials, referenceDocType: 'WORK_ORDER_CAPITALIZATION', referenceDocNumber: reference, actor: meta.actor, timestamp: date }).save({ session });
      const record = { _id: id, orgId, requestId, fingerprint, itemId: String(kit._id), date, actorId, producedQuantity: quantity, goodQuantity, scrapQuantity: scrap,
        materialValueMinor, finishedValueMinor, scrapValueMinor, outputSerialNumbers: outputSerials, outputBatch, sourceWarehouseId: String(source._id), sourceBin, targetWarehouseId: String(target._id), targetBin, layerId: String(layer._id), consumptions, overheads, currency, laborOverheadValueMinor, accountingStatus: 'Pending' };
      await mongoose.connection.collection('inventoryassemblies').insertOne(record, { session }); return record;
    };
    return meta.session ? execute(meta.session) : mongoose.connection.transaction(execute);
  }
}
