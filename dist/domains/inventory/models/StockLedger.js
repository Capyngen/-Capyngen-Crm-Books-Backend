"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.StockLedger = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const StockLedgerSchema = new mongoose_1.Schema({
    companyId: { type: String, index: true },
    orgId: { type: String, index: true },
    itemId: { type: mongoose_1.Schema.Types.Mixed, required: true, index: true },
    itemSku: { type: String, default: '', index: true },
    itemName: { type: String, default: '' },
    fromLocation: {
        type: { type: String, default: 'STORAGE_BIN' },
        code: { type: String, default: 'MAIN_WAREHOUSE' }
    },
    toLocation: {
        type: { type: String, default: 'STORAGE_BIN' },
        code: { type: String, default: 'MAIN_WAREHOUSE' }
    },
    bucketFrom: { type: String, default: 'ACTIVE_STORAGE_BINS' },
    bucketTo: { type: String, default: 'ACTIVE_STORAGE_BINS' },
    quantity: { type: Number, required: true },
    valuationRate: { type: Number, default: 0 },
    totalValuation: { type: Number, default: 0 },
    referenceDocType: {
        type: String,
        enum: ['PURCHASE_ORDER', 'PURCHASE_RECEIVE', 'PUTAWAY', 'SALES_ORDER', 'PACKAGE', 'SHIPMENT', 'ADJUSTMENT', 'MOVE_ORDER', 'SALES_RETURN'],
        required: true
    },
    referenceDocNumber: { type: String, required: true, index: true },
    batchNumber: { type: String, default: '' },
    serialNumbers: [{ type: String }],
    actor: {
        userId: { type: String },
        name: { type: String, default: 'System' },
        role: { type: String, default: 'Operator' }
    },
    timestamp: { type: Date, default: Date.now }
}, { timestamps: true });
StockLedgerSchema.index({ orgId: 1, itemId: 1, timestamp: -1 });
StockLedgerSchema.index({ orgId: 1, referenceDocNumber: 1 });
const StockLedger = mongoose_1.default.models.StockLedger || mongoose_1.default.model('StockLedger', StockLedgerSchema, 'stockledgers');
exports.StockLedger = StockLedger;
exports.default = StockLedger;
