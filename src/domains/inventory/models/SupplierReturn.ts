import mongoose, { Schema, type Types } from 'mongoose';

export const supplierReturnStatuses = ['Ready to Dispatch', 'Dispatched', 'Acknowledged', 'Cancelled'] as const;
export type SupplierReturnStatus = typeof supplierReturnStatuses[number];

export interface SupplierReturnLine {
  receiptLineId: string;
  purchaseOrderLineId: string;
  itemId: string;
  sku: string;
  name: string;
  batchNumber?: string;
  quantity: number;
  putawayId?: string;
  warehouseId?: string;
  bin?: string;
  accrualReversalMinor?: number;
  carryingCostMinor?: number;
  costMovementId?: string;
  serialNumbers?: string[];
}

interface SupplierReturnEvent {
  date: Date;
  actorId: string;
  actorName: string;
}

export interface ISupplierReturn {
  orgId: string;
  companyId: string;
  purchaseReceiveId: string;
  purchaseOrderId: string;
  vendorId: string;
  vendorName: string;
  grnNumber: string;
  poNumber: string;
  stagingDock: string;
  returnNumber: string;
  requestId: string;
  source?: 'QC Rejected' | 'Accepted Stock';
  resolution?: 'Credit' | 'Replacement';
  billId?: string;
  vendorCreditId?: string;
  status: SupplierReturnStatus;
  items: SupplierReturnLine[];
  reason: string;
  supplierReference?: string;
  createdBy: SupplierReturnEvent;
  dispatch?: SupplierReturnEvent & { reference: string };
  acknowledgement?: SupplierReturnEvent & { reference: string };
  cancellation?: SupplierReturnEvent & { reason: string };
  createdAt: Date;
  updatedAt: Date;
  _id: Types.ObjectId;
}

const event = {
  date: { type: Date, required: true },
  actorId: { type: String, required: true },
  actorName: { type: String, required: true }
};

const schema = new Schema<ISupplierReturn>({
  orgId: { type: String, required: true },
  companyId: { type: String, required: true },
  purchaseReceiveId: { type: String, required: true },
  purchaseOrderId: { type: String, required: true },
  vendorId: { type: String, required: true },
  vendorName: String,
  grnNumber: { type: String, required: true },
  poNumber: { type: String, required: true },
  stagingDock: String,
  returnNumber: { type: String, required: true },
  requestId: { type: String, required: true },
  source: { type: String, enum: ['QC Rejected', 'Accepted Stock'], default: 'QC Rejected' },
  resolution: { type: String, enum: ['Credit', 'Replacement'], default: 'Credit' },
  billId: String, vendorCreditId: String,
  status: { type: String, enum: supplierReturnStatuses, required: true },
  items: [{
    _id: false, receiptLineId: { type: String, required: true },
    purchaseOrderLineId: { type: String, required: true }, itemId: { type: String, required: true },
    putawayId: String, warehouseId: String, bin: String, accrualReversalMinor: Number, carryingCostMinor: Number, costMovementId: String,
    sku: String, name: String, batchNumber: String, serialNumbers: [{ type: String }], quantity: { type: Number, required: true }
  }],
  reason: { type: String, required: true, maxlength: 500 },
  supplierReference: { type: String, maxlength: 120 },
  createdBy: { type: new Schema(event, { _id: false }), required: true },
  dispatch: new Schema({ ...event, reference: { type: String, required: true, maxlength: 120 } }, { _id: false }),
  acknowledgement: new Schema({ ...event, reference: { type: String, required: true, maxlength: 120 } }, { _id: false }),
  cancellation: new Schema({ ...event, reason: { type: String, required: true, maxlength: 500 } }, { _id: false })
}, { timestamps: true });

schema.index({ orgId: 1, purchaseReceiveId: 1, requestId: 1 }, { unique: true });
schema.index({ orgId: 1, returnNumber: 1 }, { unique: true });

export default mongoose.model<ISupplierReturn>('SupplierReturn', schema);
