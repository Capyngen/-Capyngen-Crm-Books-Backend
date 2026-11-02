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
const ERPConfigSchema = new mongoose_1.Schema({
    orgId: { type: String, required: true, unique: true, index: true },
    controlProfile: {
        type: String,
        enum: ['LITE', 'STANDARD', 'STRICT'],
        default: 'STANDARD'
    },
    tolerances: {
        overDeliveryTolerancePct: { type: Number, default: 5 },
        underDeliveryTolerancePct: { type: Number, default: 5 },
        priceVarianceTolerancePct: { type: Number, default: 2 },
        reservationTtlHours: { type: Number, default: 2 },
        softReservationHours: { type: Number, default: 48 },
        scheduledDeliveryLeadWindowDays: { type: Number, default: 3 },
        confirmedSoReminderDays: { type: Number, default: 7 },
        confirmedSoAutoReleaseDays: { type: Number, default: 15 },
        negativeStockMaxHours: { type: Number, default: 24 },
        negativeStockAllowedCategories: { type: [String], default: ['CONSUMABLES', 'PACKING_MATERIAL'] },
        msmeDaysWithAgreement: { type: Number, default: 45 },
        msmeDaysWithoutAgreement: { type: Number, default: 15 },
        rule37ItcReversalDays: { type: Number, default: 180 },
        dunningIntervalsDays: { type: [Number], default: [0, 3, 7, 10] }
    },
    tieredApprovalThresholds: {
        tier0AutoLimit: { type: Number, default: 5000 },
        tier1Limit: { type: Number, default: 50000 },
        tier2Limit: { type: Number, default: 200000 },
        tier3Limit: { type: Number, default: 200000 },
        cumulativeDailyUserLimit: { type: Number, default: 25000 }
    },
    statusRegistries: {
        locations: {
            type: [String],
            default: [
                'INBOUND_DOCK',
                'QC_AREA',
                'STORAGE_BINS',
                'PICK_CART',
                'PACKING_TABLE',
                'OUTBOUND_BAY',
                'TRANSIT_INTERWH',
                'SCRAP_BAY',
                'WIP_SHOP_FLOOR',
                'RETURN_DOCK',
                'CUSTOMER_TRANSIT',
                'RTO_TRANSIT'
            ]
        },
        statuses: {
            type: [String],
            default: [
                'AVAILABLE',
                'QC_HOLD',
                'QUARANTINE',
                'ADJ_HOLD',
                'EXCESS_HOLD',
                'UNDER_INVESTIGATION',
                'RETURN_PENDING_QC',
                'REWORK',
                'DAMAGED'
            ]
        },
        reservationStatuses: {
            type: [String],
            default: ['ACTIVE', 'PICKED', 'RELEASED', 'EXPIRED']
        },
        documentStatuses: {
            type: mongoose_1.Schema.Types.Mixed,
            default: {
                purchaseOrder: ['DRAFT', 'ISSUED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED', 'CANCELLED'],
                salesOrder: ['DRAFT', 'CONFIRMED', 'ALLOCATED', 'PICKING', 'PACKED', 'DISPATCHED', 'DELIVERED', 'CLOSED'],
                grn: ['DRAFT', 'ACCEPTED', 'QUARANTINE_SPLIT', 'POSTED'],
                invoice: ['DRAFT', 'IRN_GENERATED', 'DISPATCHED', 'PAID', 'VOID']
            }
        }
    },
    taxTable: {
        defaultGstRate: { type: Number, default: 18 },
        rateRules: {
            type: [
                {
                    hsnSacCode: String,
                    description: String,
                    taxRate: Number,
                    isInterstate: Boolean,
                    cgstRate: Number,
                    sgstRate: Number,
                    igstRate: Number
                }
            ],
            default: [
                {
                    hsnSacCode: '8708',
                    description: 'Automobile Parts & Hardware',
                    taxRate: 18,
                    isInterstate: false,
                    cgstRate: 9,
                    sgstRate: 9,
                    igstRate: 0
                },
                {
                    hsnSacCode: '8708-INTER',
                    description: 'Automobile Parts Interstate',
                    taxRate: 18,
                    isInterstate: true,
                    cgstRate: 0,
                    sgstRate: 0,
                    igstRate: 18
                },
                {
                    hsnSacCode: '9983',
                    description: 'IT & Cloud SaaS Services',
                    taxRate: 18,
                    isInterstate: false,
                    cgstRate: 9,
                    sgstRate: 9,
                    igstRate: 0
                }
            ]
        },
        tdsRates: {
            type: mongoose_1.Schema.Types.Mixed,
            default: {
                '194C': 2,
                '194J': 10,
                '194Q': 0.1,
                '194I': 10
            }
        },
        tcsRates: {
            type: mongoose_1.Schema.Types.Mixed,
            default: {
                '206C': 0.1
            }
        }
    }
}, { timestamps: true });
ERPConfigSchema.statics.getOrCreate = async function (orgId) {
    let config = await this.findOne({ orgId });
    if (!config) {
        config = await this.create({ orgId });
    }
    return config;
};
exports.default = mongoose_1.default.models.ERPConfig ||
    mongoose_1.default.model('ERPConfig', ERPConfigSchema);
