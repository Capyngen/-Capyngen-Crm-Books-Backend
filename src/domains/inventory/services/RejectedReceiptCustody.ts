import mongoose, { type ClientSession } from 'mongoose';
import StockLedger from '../models/StockLedger';

export interface WarehouseActor {
  userId: string;
  name: string;
  role: string;
}

export interface RejectedReceiptLine {
  lineId: string;
  purchaseOrderLineId: string;
  itemId: string;
  sku?: string;
  name?: string;
  rejected: number;
  batchNumber?: string;
  rejectedSerialNumbers?: string[];
}

export function rejectedCustodyLocation(grnNumber: string) {
  return { type: 'QC_HOLD', code: grnNumber };
}

export async function recordRejectedReceiptCustody(orgId: string, receipt: {
  id: string; grnNumber: string; stagingDock?: string; inspectedAt: Date; items: RejectedReceiptLine[];
}, actor: WarehouseActor, session: ClientSession) {
  const rejected = receipt.items.filter(line => line.lineId && line.itemId && Number.isFinite(line.rejected) && line.rejected > 0);
  if (!rejected.length) return;
  await StockLedger.insertMany(rejected.map(line => ({
    orgId, companyId: orgId, itemId: mongoose.isValidObjectId(line.itemId) ? new mongoose.Types.ObjectId(line.itemId) : line.itemId, itemSku: line.sku, itemName: line.name,
    fromLocation: { type: 'DOCK_BAY', code: receipt.stagingDock || 'INBOUND_DOCK' },
    toLocation: rejectedCustodyLocation(receipt.grnNumber),
    bucketFrom: 'INBOUND_DOCK', bucketTo: 'QUARANTINE_QC', quantity: line.rejected,
    valuationRate: 0, totalValuation: 0,
    referenceDocType: 'PURCHASE_RECEIVE', referenceDocNumber: receipt.grnNumber,
    purchaseReceiveId: receipt.id, purchaseReceiveLineId: line.lineId, batchNumber: line.batchNumber, serialNumbers: line.rejectedSerialNumbers,
    actor, timestamp: receipt.inspectedAt
  })), { session });
}
