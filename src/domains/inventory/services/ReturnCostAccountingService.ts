import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import InventoryCostRecognition from '../models/InventoryCostRecognition';
import Invoice from '../../billing/models/Invoice';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { LedgerService } from '../../books/services/ledgerService';
import { lockAccountingState } from '../../books/services/accountingState';
import { buildTenantFilter } from '../../../core/utils/tenantFilter';
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });

export async function previewReturnCostAccounting(orgId: string, returnId: string) {
  const layers = await InventoryCostLayer.find({ orgId, sourceType: 'CustomerReturn', sourceId: returnId }).lean();
  const movementIds = layers.flatMap(layer => layer.returnAllocations.flatMap(row => row.movementId ? [row.movementId] : []));
  const recognitions = await InventoryCostRecognition.find({ orgId, status: 'Posted', 'allocations.movementId': { $in: movementIds } }).lean();
  const invoices = await Invoice.find({ ...buildTenantFilter(orgId), _id: { $in: recognitions.map(row => row.invoiceId) } }).select('invoiceNumber').lean();
  const reviews = await mongoose.connection.collection('returncostaccounting').find({ orgId, returnId }).toArray();
  return { layers, recognitions: recognitions.map(row => ({ id: String(row._id), invoiceId: row.invoiceId,
    invoiceNumber: invoices.find(invoice => String(invoice._id) === row.invoiceId)?.invoiceNumber || row.invoiceId,
    allocations: row.allocations, returns: row.returns.filter(entry => entry.active) })), reviews };
}

export async function postReturnCostAccounting(orgId: string, returnId: string, actorId: string, input: any) {
  if (!orgId || !actorId || !mongoose.isValidObjectId(input.layerId) || !Array.isArray(input.allocations) || !input.allocations.length ||
      typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200 || typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 500) throw fail('Select the returned cost layer, original invoice/unbilled allocations and review reason', 400);
  const id = new mongoose.Types.ObjectId(createHash('sha256').update(orgId + ':return-cost:' + input.layerId + ':' + input.requestId).digest('hex').slice(0, 24));
  const signature = JSON.stringify(input.allocations);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const prior = await mongoose.connection.collection('returncostaccounting').findOne({ _id: id, orgId }, { session });
    if (prior) { if (prior.signature !== signature || prior.status !== 'Posted') throw fail('This return cost already has different or reversed accounting; review its history'); return prior; }
    if (await mongoose.connection.collection('returncostaccounting').findOne({ orgId, layerId: input.layerId, status: 'Posted' }, { session })) throw fail('This returned layer already has active reviewed accounting');
    const layer = await InventoryCostLayer.findOne({ _id: input.layerId, orgId, sourceId: returnId, sourceType: 'CustomerReturn' }).session(session);
    if (!layer || !layer.returnAllocations.length) throw fail('Reconcile original shipment movement references before accounting for this return');
    const remaining = new Map(layer.returnAllocations.map(row => [String(row.movementId), { quantity: row.quantity || 0, valueMinor: row.valueMinor || 0 }]));
    let inventoryMinor = 0, recognizedMinor = 0;
    const savedAllocations = [];
    for (const selection of input.allocations) {
      const movementId = String(selection.movementId || ''), source = remaining.get(movementId);
      if (!source || typeof selection.quantity !== 'number' || !Number.isFinite(selection.quantity) || selection.quantity <= 0 || selection.quantity > source.quantity + 1e-9) throw fail('Select actual quantities from the original returned shipment movements', 400);
      const valueMinor = Math.abs(selection.quantity - source.quantity) < 1e-9 ? source.valueMinor : Math.round(source.valueMinor * selection.quantity / source.quantity);
      source.quantity = Number((source.quantity - selection.quantity).toFixed(9)); source.valueMinor -= valueMinor;
      let expenseMinor = 0;
      if (selection.recognitionId) {
        const recognition = await InventoryCostRecognition.findOne({ _id: selection.recognitionId, orgId, status: 'Posted' }).session(session);
        if (!recognition) throw fail('Original invoice cost recognition is unavailable');
        const matches = recognition.allocations.filter(row => String(row.movementId) === movementId);
        const returned = recognition.returns.filter(row => row.active && String(row.movementId) === movementId);
        const availableQty = matches.reduce((sum, row) => sum + (row.quantity || 0), 0) - returned.reduce((sum, row) => sum + (row.quantity || 0), 0);
        const availableValue = matches.reduce((sum, row) => sum + (row.valueMinor || 0), 0) + recognition.costAdjustments.filter(row => row.active && String(row.movementId) === movementId).reduce((sum, row) => sum + (row.valueMinor || 0), 0) - returned.reduce((sum, row) => sum + (row.valueMinor || 0), 0);
        if (selection.quantity > availableQty + 1e-9 || availableValue < 0) throw fail('Returned quantity exceeds this invoice cost allocation');
        expenseMinor = Math.abs(selection.quantity - availableQty) < 1e-9 ? availableValue : Math.round(availableValue * selection.quantity / availableQty);
        recognition.returns.push({ layerId: layer._id, movementId: new mongoose.Types.ObjectId(movementId), quantity: selection.quantity, valueMinor: expenseMinor, active: true });
        await recognition.save({ session }); inventoryMinor += valueMinor; recognizedMinor += expenseMinor;
      } else {
        const movement = await InventoryCostMovement.findOne({ _id: movementId, orgId, sourceType: 'Shipment' }).session(session);
        const records = await InventoryCostRecognition.find({ orgId, status: 'Posted', 'allocations.movementId': movementId }).session(session);
        const recognizedQty = records.flatMap(record => record.allocations.filter(row => String(row.movementId) === movementId)).reduce((sum, row) => sum + (row.quantity || 0), 0);
        const alreadyReturnedRecognized = records.flatMap(record => record.returns.filter(row => row.active && String(row.movementId) === movementId)).reduce((sum, row) => sum + (row.quantity || 0), 0);
        const allReviews = await mongoose.connection.collection('returncostaccounting').find({ orgId, status: 'Posted', 'allocations.movementId': movementId }, { session }).toArray();
        const usedUnbilled = allReviews.flatMap(record => record.allocations).filter(row => row.movementId === movementId && !row.recognitionId).reduce((sum, row) => sum + row.quantity, 0);
        if (!movement || selection.quantity > movement.quantity - recognizedQty - usedUnbilled - savedAllocations.filter(row => row.movementId === movementId && !row.recognitionId).reduce((sum, row) => sum + row.quantity, 0) + 1e-9) throw fail('The selected return quantity is already invoice-recognized; select the original invoice');
      }
      savedAllocations.push({ movementId, recognitionId: selection.recognitionId || null, quantity: selection.quantity, sourceValueMinor: valueMinor, expenseMinor });
    }
    if ([...remaining.values()].some(row => Math.abs(row.quantity) > 1e-8 || row.valueMinor !== 0)) throw fail('Review the original invoice or unbilled allocation for the complete returned cost layer');
    const date = new Date();
    const account = async (name: string, type: string) => {
      const rows = await ChartOfAccount.find({ orgId, status: 'Active', $or: [{ systemAccountType: name }, { accountName: name, accountType: type }] }).session(session);
      if (rows.length > 1) throw fail('Reconcile ambiguous return cost account: ' + name);
      if (rows[0]) return String(rows[0]._id);
      return String((await new ChartOfAccount({ orgId, accountName: name, accountType: type, systemAccountType: name, isSystemAccount: true }).save({ session }))._id);
    };
    let postingId: string | undefined;
    if (inventoryMinor || recognizedMinor) {
      const lines = [{ accountId: await account('Inventory Asset', 'Stock Asset'), debit: inventoryMinor }, { accountId: await account('Cost of Goods Sold', 'Cost of Goods Sold'), credit: recognizedMinor }];
      const variance = inventoryMinor - recognizedMinor;
      if (variance) lines.push({ accountId: await account('Customer Return Carrying Cost Difference', 'Expense'), ...(variance > 0 ? { credit: variance } : { debit: -variance }) });
      const posting = await LedgerService.postTransaction(orgId, String(id), 'CustomerReturnCost', date, lines.map(line => ({ ...line, debit: (line.debit || 0) / 100, credit: (line.credit || 0) / 100 })), { session, currency: layer.currency });
      postingId = String(posting._id);
    }
    const review = { _id: id, orgId, returnId, layerId: input.layerId, actorId, date, reason: input.reason.trim(), signature, allocations: savedAllocations,
      inventoryMinor, recognizedMinor, postingId, status: 'Posted' };
    await mongoose.connection.collection('returncostaccounting').insertOne(review, { session }); return review;
  });
}

export async function reverseReturnCostAccounting(orgId: string, returnId: string, id: string, actorId: string, reason: string) {
  if (!orgId || !actorId || !mongoose.isValidObjectId(id) || typeof reason !== 'string' || !reason.trim() || reason.length > 500) throw fail('Verified actor and reversal reason are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const review = await mongoose.connection.collection('returncostaccounting').findOne({ _id: new mongoose.Types.ObjectId(id), orgId, returnId }, { session });
    if (!review) throw fail('Return cost accounting not found', 404);
    if (review.status === 'Reversed') return review;
    const layer = await InventoryCostLayer.findOne({ _id: review.layerId, orgId }).session(session);
    if (!layer || layer.remainingQty !== layer.quantity) throw fail('Reverse subsequent stock consumption/write-off before reversing its original return cost accounting');
    const date = new Date();
    if (review.postingId) await LedgerService.voidTransaction(orgId, id, date, session);
    const records = await InventoryCostRecognition.find({ orgId, returns: { $elemMatch: { layerId: layer._id, active: true } } }).session(session);
    for (const record of records) { record.returns.forEach(row => { if (String(row.layerId) === review.layerId) row.active = false; }); await record.save({ session }); }
    await mongoose.connection.collection('returncostaccounting').updateOne({ _id: review._id, orgId }, { $set: { status: 'Reversed', reversal: { date, actorId, reason: reason.trim() } } }, { session });
    return { ...review, status: 'Reversed' };
  });
}
