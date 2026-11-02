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
const mongoose_1 = __importStar(require("mongoose"));
const StockBalanceSchema = new mongoose_1.Schema({
    orgId: { type: String, required: true, index: true },
    warehouseId: { type: String, required: true, index: true },
    itemId: { type: mongoose_1.Schema.Types.Mixed, required: true, index: true },
    itemSku: { type: String, required: true, index: true },
    location: { type: String, required: true, index: true },
    binCode: { type: String, default: 'MAIN_BIN', index: true },
    status: { type: String, required: true, index: true },
    batchId: { type: String, index: true },
    serialNumber: { type: String, index: true },
    quantity: { type: Number, required: true, default: 0 },
    uom: { type: String, default: 'pcs' },
    unitCost: { type: Number, default: 0 },
    totalValuation: { type: Number, default: 0 }
}, { timestamps: true });
// Unique compound index on item, warehouse, location, bin, status, batch and serial
StockBalanceSchema.index({
    orgId: 1,
    warehouseId: 1,
    itemId: 1,
    location: 1,
    binCode: 1,
    status: 1,
    batchId: 1,
    serialNumber: 1
}, { unique: true });
exports.default = mongoose_1.default.models.StockBalance ||
    mongoose_1.default.model('StockBalance', StockBalanceSchema);
