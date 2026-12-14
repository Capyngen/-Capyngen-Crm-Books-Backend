import TransferOrder from '../models/TransferOrder';
import mongoose, { type ClientSession } from 'mongoose';
import Item from '../models/Item';
import InventoryCostLayer from '../models/InventoryCostLayer';
import { buildTenantFilter } from '../../../core/utils/tenantFilter';
import { CurrencyService } from '../../books/services/currencyService';

export interface IFIFOConsumptionResult {
  totalCOGS: number;
  effectiveUnitCost: number;
  consumedLayers: {
    date: Date;
    quantity: number;
    unitCost: number;
    referenceDoc?: string;
  }[];
}

export class InventoryValuationService {
  /**
   * Recalculates Weighted Average Cost (WAC) on new stock receipt
   */
  static calculateWAC(
    currentStock: number,
    currentWAC: number,
    inboundQty: number,
    inboundRate: number
  ): number {
    const totalQty = currentStock + inboundQty;
    if (totalQty <= 0) return inboundRate > 0 ? inboundRate : currentWAC;
    const totalValuation = (currentStock * currentWAC) + (inboundQty * inboundRate);
    return Math.round((totalValuation / totalQty) * 100) / 100;
  }

  /**
   * Get Live Valuation of All Items (Comparing FIFO layers vs WAC)
   */
  static async getValuationReport(orgId: string, session?: ClientSession) {
    if (!orgId) throw Object.assign(new Error('Authenticated workspace is required'), { statusCode: 401 });
    const filter = buildTenantFilter(orgId);
    const items = await Item.find(filter).session(session || null).lean();
    const layers = await InventoryCostLayer.find({ orgId }).session(session || null).lean();
    const currency = await CurrencyService.getBaseCurrency(orgId);
    const transfers = await TransferOrder.find({ ...filter, status: 'In Transit' }).session(session || null).lean();
    const transitByItem = new Map<string, number>();
    for (const transfer of transfers) for (const line of transfer.items) if (line.dispatchedAmountMinor !== undefined) {
      const key = String(line.item); transitByItem.set(key, (transitByItem.get(key) || 0) + line.quantity - (line.receivedQuantity || 0));
    }
    const byItem = new Map<string, typeof layers>();
    for (const layer of layers) {
      const key = String(layer.itemId); const position = byItem.get(key) || []; position.push(layer); byItem.set(key, position);
    }

    return items.map((item: any) => {
      const stock = Number(item.stock ?? item.stockOnHand ?? 0);
      const costLayers = byItem.get(String(item._id)) || [];
      const costedQuantity = costLayers.reduce((sum, layer) => sum + layer.remainingQty, 0);
      const valueMinor = costLayers.reduce((sum, layer) => sum + layer.remainingValueMinor, 0);
      const inTransitQuantity = transitByItem.get(String(item._id)) || 0;
      const costedTransitQuantity = costLayers.filter(layer => layer.custody === 'Transit').reduce((sum, layer) => sum + layer.remainingQty, 0);
      const quarantineQuantity = costLayers.filter(layer => layer.custody === 'Quarantine').reduce((sum, layer) => sum + layer.remainingQty, 0);
      const ownedQuantity = stock + inTransitQuantity + quarantineQuantity;
      const reconciled = Math.abs(costedTransitQuantity - inTransitQuantity) < 1e-8 && Number.isFinite(stock) && stock >= 0 && Math.abs(ownedQuantity - costedQuantity) < 1e-8 && Number.isSafeInteger(valueMinor) && valueMinor >= 0 &&
        costLayers.every(layer => layer.currency === currency && layer.remainingQty >= 0 && layer.remainingValueMinor >= 0);
      const assetValue = reconciled ? valueMinor / 100 : null;
      const costPerUnit = reconciled ? (ownedQuantity ? valueMinor / 100 / ownedQuantity : 0) : null;

      return {
        itemId: item._id,
        id: String(item._id), item: item.name, currency, quantityOnHand: stock,
        costedQuantity, ownedQuantity, inTransitQuantity, quarantineQuantity, costPerUnit, assetValue, needsReconciliation: !reconciled,
        name: item.name,
        sku: item.sku,
        stockOnHand: stock,
        unit: item.unit || 'pcs',
        wacRate: item.valuationMethod === 'WAC' ? costPerUnit : null,
        wacValuation: item.valuationMethod === 'WAC' ? assetValue : null,
        fifoValuation: item.valuationMethod !== 'WAC' ? assetValue : null,
        variance: null,
        valuationMethod: item.valuationMethod || 'FIFO'
      };
    });
  }
}
