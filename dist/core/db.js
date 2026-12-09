"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDB = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const LEGACY_SINGLE_FIELD_INDEXES = [
    { collection: 'quotes', indexName: 'quoteNumber_1', compoundKey: { orgId: 1, quoteNumber: 1 } },
    { collection: 'salesorders', indexName: 'salesOrderNumber_1', compoundKey: { orgId: 1, salesOrderNumber: 1 } },
    { collection: 'employeeexpenseclaims', indexName: 'claimNumber_1', compoundKey: { orgId: 1, claimNumber: 1 } },
    { collection: 'fixedassets', indexName: 'assetNumber_1', compoundKey: { orgId: 1, assetNumber: 1 } },
    { collection: 'booksjournals', indexName: 'journalNumber_1', compoundKey: { orgId: 1, journalNumber: 1 } },
    { collection: 'payrollbatches', indexName: 'batchNumber_1', compoundKey: { orgId: 1, batchNumber: 1 } },
    { collection: 'payslips', indexName: 'payslipNumber_1', compoundKey: { orgId: 1, payslipNumber: 1 } },
];
async function reconcileMultiTenantIndexes() {
    const db = mongoose_1.default.connection.db;
    if (!db)
        return;
    for (const spec of LEGACY_SINGLE_FIELD_INDEXES) {
        try {
            const col = db.collection(spec.collection);
            const indexes = await col.indexes().catch(() => []);
            if (indexes.some((idx) => idx.name === spec.indexName)) {
                await col.dropIndex(spec.indexName);
                console.log(`[DB] Dropped legacy global unique index ${spec.collection}.${spec.indexName}`);
            }
            await col.createIndex(spec.compoundKey, {
                unique: true,
                partialFilterExpression: { orgId: { $type: 'string' } },
            }).catch(() => { });
        }
        catch (e) {
            console.warn(`[DB] Index reconcile skipped for ${spec.collection}:`, e?.message || e);
        }
    }
}
const connectDB = async () => {
    try {
        const conn = await mongoose_1.default.connect(process.env.MONGODB_URI || '');
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        await reconcileMultiTenantIndexes();
    }
    catch (error) {
        console.error(`Error connecting to MongoDB: ${error.message}`);
        process.exit(1);
    }
};
exports.connectDB = connectDB;
