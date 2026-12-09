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
exports.CrmIntegrationConfig = exports.LifecycleEvent = exports.WebhookDeliveryLog = exports.WebhookSubscription = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const WebhookSubscriptionSchema = new mongoose_1.Schema({
    orgId: { type: String, required: true, index: true },
    url: { type: String, required: true },
    description: { type: String },
    events: [{ type: String }],
    secret: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    failureCount: { type: Number, default: 0 },
    lastDeliveryStatus: { type: String },
    lastDeliveredAt: { type: Date }
}, { timestamps: true });
exports.WebhookSubscription = mongoose_1.default.models.WebhookSubscription || mongoose_1.default.model('WebhookSubscription', WebhookSubscriptionSchema);
const WebhookDeliveryLogSchema = new mongoose_1.Schema({
    orgId: { type: String, required: true, index: true },
    subscriptionId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'WebhookSubscription', required: true, index: true },
    event: { type: String, required: true, index: true },
    url: { type: String, required: true },
    requestHeaders: { type: mongoose_1.Schema.Types.Mixed },
    requestPayload: { type: mongoose_1.Schema.Types.Mixed },
    responseStatus: { type: Number },
    responseBody: { type: String },
    latencyMs: { type: Number },
    isSuccess: { type: Boolean, default: false },
    errorMessage: { type: String }
}, { timestamps: true });
exports.WebhookDeliveryLog = mongoose_1.default.models.WebhookDeliveryLog || mongoose_1.default.model('WebhookDeliveryLog', WebhookDeliveryLogSchema);
const LifecycleEventSchema = new mongoose_1.Schema({
    orgId: { type: String, required: true, index: true },
    eventId: { type: String, required: true, unique: true },
    eventType: { type: String, required: true, index: true },
    domain: { type: String, required: true, enum: ['billing', 'books', 'inventory'], default: 'billing' },
    entityId: { type: String },
    payload: { type: mongoose_1.Schema.Types.Mixed },
    status: { type: String, enum: ['DELIVERED', 'PENDING', 'FAILED'], default: 'DELIVERED' },
    subscribersNotified: { type: Number, default: 0 }
}, { timestamps: true });
exports.LifecycleEvent = mongoose_1.default.models.LifecycleEvent || mongoose_1.default.model('LifecycleEvent', LifecycleEventSchema);
const CrmIntegrationConfigSchema = new mongoose_1.Schema({
    orgId: { type: String, required: true, unique: true, index: true },
    crmSigningSecret: { type: String, required: true },
    enabled: { type: Boolean, default: true }
}, { timestamps: true });
exports.CrmIntegrationConfig = mongoose_1.default.models.CrmIntegrationConfig || mongoose_1.default.model('CrmIntegrationConfig', CrmIntegrationConfigSchema);
