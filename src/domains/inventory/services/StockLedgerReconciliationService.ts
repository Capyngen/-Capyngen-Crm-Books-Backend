import mongoose, { type ClientSession } from 'mongoose';
import InventoryAdjustment from '../models/InventoryAdjustment';
import { createHash } from 'node:crypto';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import InventoryCostRecognition from '../models/InventoryCostRecognition';
import LandedCost from '../models/LandedCost';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import LedgerEntry from '../../books/models/LedgerEntry';
import { CurrencyService } from '../../books/services/currencyService';
import { lockAccountingState } from '../../books/services/accountingState';
import { InventoryValuationService } from './InventoryValuationService';

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export async function previewStockLedgerReconciliation(orgId: string, session?: ClientSession) {
  if (!orgId) throw fail('Verified workspace is required', 401);
  const currency = await CurrencyService.getBaseCurrency(orgId);
  const [positions, accounts, entries, layers, movements, recognitions, operationalCharges, costReviews, assemblies, adjustments] = await Promise.all([
    InventoryValuationService.getValuationReport(orgId, session),
    ChartOfAccount.find({ orgId, status: 'Active', $or: [{ accountType: 'Stock Asset' }, { systemAccountType: { $in: ['Inventory Asset', 'Inventory In-Transit'] } }] }).select('accountName accountType systemAccountType').session(session || null).lean(),
    LedgerEntry.find({ orgId, status: 'Posted' }).session(session || null).lean(),
    InventoryCostLayer.find({ orgId }).session(session || null).lean(), InventoryCostMovement.find({ orgId, sourceType: 'Shipment' }).session(session || null).lean(),
    InventoryCostRecognition.find({ orgId, status: 'Posted' }).session(session || null).lean(), LandedCost.find({ orgId, sourceMode: 'Operational', status: 'Applied', postingId: { $exists: false } }).select('_id totalCharges').session(session || null).lean(),
    mongoose.connection.collection('historicalstockcostreviews').find({ orgId, accountingStatus: { $ne: 'Reconciled' } }, { session }).toArray(),
    mongoose.connection.collection('inventoryassemblies').find({ orgId, accountingStatus: { $nin: ['Posted', 'Reversed'] } }, { session }).toArray(),
    InventoryAdjustment.find({ orgId, status: 'Adjusted', accountingStatus: { $ne: 'Posted' } }).select('_id referenceNumber totalValue').session(session || null).lean(),
  ]);
  const accountIds = new Set(accounts.map(account => String(account._id)));
  const names = new Map<string, number>();
  accounts.forEach(account => names.set(account.accountName, (names.get(account.accountName) || 0) + 1));
  const ledgerRows = entries.flatMap(entry => entry.lines.filter(line => accountIds.has(String(line.accountId)) || names.has(String(line.accountId))).map(line => ({
    entryId: String(entry._id), sourceId: entry.transactionId, sourceType: entry.transactionType, date: entry.date, currency: entry.currency,
    accountId: String(line.accountId), valueMinor: Math.round(line.debit * 100) - Math.round(line.credit * 100),
  })));
  const mixedCurrency = ledgerRows.some(row => row.currency !== currency);
  const ambiguousMappings = [...names].filter(([, count]) => count > 1).map(([name]) => name);
  const used = new Map<string, number>();
  for (const record of recognitions) {
    for (const allocation of record.allocations) used.set(String(allocation.movementId), (used.get(String(allocation.movementId)) || 0) + (allocation.valueMinor || 0));
    for (const adjustment of record.costAdjustments.filter(row => row.active)) used.set(String(adjustment.movementId), (used.get(String(adjustment.movementId)) || 0) + (adjustment.valueMinor || 0));
  }
  for (const record of recognitions) for (const row of record.returns.filter(entry => entry.active)) used.set(String(row.movementId), (used.get(String(row.movementId)) || 0) - (row.valueMinor || 0));
  const returnReviews = await mongoose.connection.collection('returncostaccounting').find({ orgId, status: 'Posted' }, { session }).toArray();
  const adoptedReturnLayers = new Set(returnReviews.map(row => row.layerId));
  const unbilled = movements.map(movement => ({ movementId: String(movement._id), itemId: String(movement.itemId), shipmentId: movement.sourceId,
    valueMinor: movement.valueMinor + movement.costAdjustments.filter(row => row.active).reduce((sum, row) => sum + (row.valueMinor || 0), 0) - (movement.returnedValueMinor || 0) - (used.get(String(movement._id)) || 0) }));
  const negativeUnbilled = unbilled.filter(row => row.valueMinor < 0);
  const carryingValueMinor = layers.reduce((sum, layer) => sum + layer.remainingValueMinor, 0);
  const unbilledValueMinor = unbilled.reduce((sum, row) => sum + Math.max(0, row.valueMinor), 0);
  const expectedValueMinor = carryingValueMinor + unbilledValueMinor;
  const ledgerValueMinor = ledgerRows.reduce((sum, row) => sum + row.valueMinor, 0);
  const unresolvedItems = positions.filter(item => item.needsReconciliation).map(item => ({ itemId: item.id, name: item.name, physical: item.quantityOnHand, costed: item.costedQuantity }));
  const pendingReturns = layers.filter(layer => layer.sourceType === 'CustomerReturn' && !adoptedReturnLayers.has(String(layer._id))).map(layer => ({ layerId: String(layer._id), returnId: layer.sourceId, itemId: String(layer.itemId), valueMinor: layer.originalValueMinor }));
  const result = { currency, accounts, carryingValueMinor, unbilledValueMinor, expectedValueMinor, ledgerValueMinor,
    differenceMinor: expectedValueMinor - ledgerValueMinor, unresolvedItems, mixedCurrency, ambiguousMappings, negativeUnbilled,
    unbilled: unbilled.filter(row => row.valueMinor !== 0), ledgerRows,
    pendingSources: { operationalCharges, historicalCostReviews: costReviews, assemblies, adjustments, customerReturns: pendingReturns },
    state: !unresolvedItems.length && !mixedCurrency && !ambiguousMappings.length && !negativeUnbilled.length && expectedValueMinor === ledgerValueMinor ? 'Amounts match; source review required' : 'Reconciliation required',
  };
  return { ...result, version: createHash('sha256').update(JSON.stringify(result)).digest('hex') };
}

export async function recordStockReconciliationReview(orgId: string, actorId: string, input: any) {
  if (!orgId || !actorId || typeof input.version !== 'string' || typeof input.evidenceReference !== 'string' || !input.evidenceReference.trim() || input.evidenceReference.length > 1000 ||
      typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200) throw fail('Verified actor, current preview, request ID and review evidence are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const previous = await mongoose.connection.collection('stockledgerreviews').findOne({ orgId, requestId: input.requestId }, { session });
    if (previous) {
      if (previous.version !== input.version || previous.evidenceReference !== input.evidenceReference.trim()) throw fail('Review request ID belongs to different details');
      return previous;
    }
    const preview = await previewStockLedgerReconciliation(orgId, session);
    if (preview.version !== input.version) throw fail('Stock or accounting changed; refresh and review the current reconciliation');
    const review = { _id: new mongoose.Types.ObjectId(), orgId, actorId, date: new Date(), requestId: input.requestId, version: input.version,
      evidenceReference: input.evidenceReference.trim(), currency: preview.currency, expectedValueMinor: preview.expectedValueMinor,
      ledgerValueMinor: preview.ledgerValueMinor, differenceMinor: preview.differenceMinor, state: preview.state };
    await mongoose.connection.collection('stockledgerreviews').insertOne(review, { session });
    return review;
  });
}
