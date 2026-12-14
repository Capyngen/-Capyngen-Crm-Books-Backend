import { validateCostAccountingDate } from './CostAccountingDate';
import { sourceOptionQuery } from './SourceOptionQuery';
import InventoryAdjustment from '../models/InventoryAdjustment';
import WorkOrder from '../models/WorkOrder';
import Bill from '../models/Bill';
import InventoryChargeSource from '../models/InventoryChargeSource';
import { sourceBudget } from './LandedCostService';
import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import InventoryCostLayer from '../models/InventoryCostLayer';
import SalesReturn from '../models/SalesReturn';
import LedgerEntry from '../../books/models/LedgerEntry';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { LedgerService } from '../../books/services/ledgerService';
import { lockAccountingState } from '../../books/services/accountingState';
import { CurrencyService } from '../../books/services/currencyService';
import { scopedIdFilter, buildTenantFilter } from '../../../core/utils/tenantFilter';
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export async function previewStockAccountingSources(orgId: string, input: { page?: unknown; q?: unknown } = {}) {
  const query = sourceOptionQuery(input);
  const [historical, assemblies, returns, accounts, postings, adopted, adjustments] = await Promise.all([
    mongoose.connection.collection('historicalstockcostreviews').find({ orgId }).toArray(),
    mongoose.connection.collection('inventoryassemblies').find({ orgId, accountingStatus: { $nin: ['Posted', 'Reversed'] }, reversal: { $exists: false } }).toArray(),
    SalesReturn.find({ ...buildTenantFilter(orgId), 'dispositions.action': 'WriteOff' }).select('rmaNumber dispositions').lean(),
    ChartOfAccount.find({ orgId, status: 'Active', accountType: { $in: ['Stock Asset', 'Equity', 'Expense', 'Cost of Goods Sold'] } }).select('accountType accountName').lean(),
    LedgerEntry.find({ orgId, status: 'Posted', ...query.filter(['transactionId', 'transactionType']) }).select('transactionId transactionType date currency lines').sort({ date: -1, _id: -1 }).skip(query.skip).limit(101).lean(),
    mongoose.connection.collection('stocksourceaccounting').find({ orgId }).sort({ date: -1, _id: -1 }).toArray(),
    InventoryAdjustment.find({ ...buildTenantFilter(orgId), status: 'Adjusted', accountingStatus: { $ne: 'Posted' } }).lean(),
  ]);
  const sourceKey = (kind: string, id: string) => kind + ':' + id;
  const used = new Set(adopted.filter(row => row.status === 'Posted').map(row => row.sourceKey));
  const rows = [
    ...adjustments.map((row: any) => ({ kind: 'Adjustment', id: String(row._id), label: row.referenceNumber, currency: '', amountMinor: row.items.reduce((sum: number, line: any) => sum + Math.round(line.valueAdjusted * 100), 0) })),
    ...historical.map(row => ({ kind: 'Historical', id: String(row._id), label: row.itemId, currency: row.currency, amountMinor: row.groups.reduce((sum: number, group: any) => sum + Math.round(group.amount * 100), 0) })),
    ...assemblies.map(row => ({ kind: 'Assembly', id: String(row._id), label: row.itemId, currency: row.currency || '', amountMinor: row.finishedValueMinor, overheads: row.overheads || [] })),
    ...returns.flatMap(record => ((record as any).dispositions || []).filter((row: any) => row.action === 'WriteOff' && !row.reversal).map((row: any) => ({ kind: 'WriteOff', id: String(record._id) + '/' + row.requestId, label: record.rmaNumber, currency: row.currency, amountMinor: row.valueMinor }))),
  ].filter(row => !used.has(sourceKey(row.kind, row.id)));
  return { currency: await CurrencyService.getBaseCurrency(orgId), rows, accounts, postings: postings.slice(0, 100), pagination: { page: query.page, hasMore: postings.length > 100 }, history: adopted };
}
export async function postStockSourceAccounting(orgId: string, actorId: string, input: any) {
  if (!orgId || !actorId || !['Historical', 'Assembly', 'WriteOff', 'Adjustment'].includes(input.kind) || typeof input.sourceId !== 'string' || typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200 || typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 1000 || !['ExistingPosting', 'PostReviewedSource'].includes(input.mode)) throw fail('Select an actual source, accounting mode and review evidence', 400);
  const sourceKey = input.kind + ':' + input.sourceId;
  const id = new mongoose.Types.ObjectId(createHash('sha256').update(orgId + ':source-accounting:' + sourceKey + ':' + input.requestId).digest('hex').slice(0, 24));
  const signature = JSON.stringify([input.mode, input.existingPostingId || null, input.inventoryAccountId || null, input.offsetAccountId || null, input.date, input.chargeMatches || []]);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const prior = await mongoose.connection.collection('stocksourceaccounting').findOne({ _id: id, orgId }, { session });
    if (prior) { if (prior.signature !== signature || prior.status !== 'Posted') throw fail('This source has different or reversed accounting; review its saved history'); return prior; }
    if (await mongoose.connection.collection('stocksourceaccounting').findOne({ orgId, sourceKey, status: 'Posted' }, { session })) throw fail('This source already has active financial adoption');
    const currency = await CurrencyService.getBaseCurrency(orgId), date = new Date(input.date);
    if (!Number.isFinite(+date)) throw fail('Enter a valid accounting date', 400);
    let inventoryDebit = 0, inventoryCredit = 0, expenseDebit = 0, source: any;
    if (input.kind === 'Historical') {
      if (!mongoose.isValidObjectId(input.sourceId)) throw fail('Select a reviewed historical cost source', 400);
      source = await mongoose.connection.collection('historicalstockcostreviews').findOne({ _id: new mongoose.Types.ObjectId(input.sourceId), orgId }, { session });
      if (!source || source.currency !== currency) throw fail('Reviewed stock cost source is unavailable or in another currency');
      const layers = await InventoryCostLayer.find({ orgId, _id: { $in: source.layerIds } }).session(session);
      if (layers.length !== source.layerIds.length) throw fail('Reconcile the original reviewed historical layers');
      inventoryDebit = layers.reduce((sum, layer) => sum + layer.originalValueMinor, 0);
    } else if (input.kind === 'Assembly') {
      if (!mongoose.isValidObjectId(input.sourceId)) throw fail('Select an actual assembly execution', 400);
      source = await mongoose.connection.collection('inventoryassemblies').findOne({ _id: new mongoose.Types.ObjectId(input.sourceId), orgId }, { session });
      if (!source || source.accountingStatus === 'Posted' || source.reversal) throw fail('Assembly accounting is unavailable or already posted');
      inventoryDebit = source.finishedValueMinor; inventoryCredit = source.materialValueMinor; expenseDebit = source.scrapValueMinor;

    } else if (input.kind === 'Adjustment') {
      source = await InventoryAdjustment.findOne({ ...scopedIdFilter(input.sourceId, orgId), status: 'Adjusted', accountingStatus: { $ne: 'Posted' } }).session(session);
      if (!source) throw fail('Actual posted stock adjustment source is unavailable');
      for (const line of source.items) { const amount = Math.round(line.valueAdjusted * 100); if (amount > 0) inventoryDebit += amount; else inventoryCredit -= amount; }
      expenseDebit = inventoryCredit - inventoryDebit;
    } else {
      const separator = input.sourceId.indexOf('/'), returnId = input.sourceId.slice(0, separator), requestId = input.sourceId.slice(separator + 1);
      const record = await SalesReturn.findOne(scopedIdFilter(returnId, orgId)).session(session);
      source = (record?.get('dispositions') || []).find((row: any) => row.requestId === requestId && row.action === 'WriteOff' && !row.reversal);
      if (!source || source.currency !== currency) throw fail('Actual write-off source is unavailable');
      if (!await mongoose.connection.collection('returncostaccounting').findOne({ orgId, layerId: source.costLayerId, status: 'Posted' }, { session })) throw fail('Review the original return cost accounting before posting its write-off');
      inventoryCredit = source.valueMinor; expenseDebit = source.valueMinor;
    }
    validateCostAccountingDate(date, [source.date]);
    const sourceDate = new Date(source.date);
    if (!Number.isFinite(+sourceDate) || sourceDate.toISOString().slice(0, 10) > date.toISOString().slice(0, 10)) throw fail('Accounting adoption must be on or after the actual source date');
    if (![inventoryDebit, inventoryCredit].every(value => Number.isSafeInteger(value) && value >= 0) || !Number.isSafeInteger(expenseDebit)) throw fail('Reconcile source carrying values before accounting adoption');
    const chargeMatches = [];
    if (input.mode === 'PostReviewedSource' && input.kind === 'Assembly') for (const charge of source.overheads || []) {
      const match = Array.isArray(input.chargeMatches) ? input.chargeMatches.find((row: any) => row.chargeSourceId === charge.chargeSourceId) : null;
      if (!match || !mongoose.isValidObjectId(match.billId) || !mongoose.isValidObjectId(match.accountId)) throw fail('Match each actual overhead charge to its posted supplier bill and cost account');
      const original = await InventoryChargeSource.findOne({ _id: charge.chargeSourceId, orgId }).session(session);
      const bill = await Bill.findOne(scopedIdFilter(match.billId, orgId)).session(session);
      if (!original || !bill || String(original.vendorId) !== String(bill.vendorId)) throw fail('Overhead bill must belong to the original charge supplier');
      const already = chargeMatches.filter(row => row.billId === match.billId && row.accountId === match.accountId).reduce((sum, row) => sum + row.valueMinor, 0);
      if (await sourceBudget(orgId, match.billId, match.accountId, currency, session, date) < charge.valueMinor + already) throw fail('Actual overhead exceeds available posted supplier charges');
      chargeMatches.push({ chargeSourceId: charge.chargeSourceId, billId: match.billId, accountId: match.accountId, valueMinor: charge.valueMinor });
    }
    let postingId = input.existingPostingId || '';
    if (input.mode === 'ExistingPosting') {
      if (!mongoose.isValidObjectId(postingId)) throw fail('Select the actual posted ledger entry', 400);
      const entry = await LedgerEntry.findOne({ _id: postingId, orgId, status: 'Posted', currency }).session(session);
      if (!entry) throw fail('Select an actual posted base-currency entry');
      validateCostAccountingDate(date, [entry.date]);
      const inventoryAccounts = await ChartOfAccount.find({ orgId, accountType: 'Stock Asset' }).session(session);
      const stockIds = new Set(inventoryAccounts.flatMap(account => [String(account._id), account.accountName]));
      const postedDebit = entry?.lines.filter(line => stockIds.has(String(line.accountId))).reduce((sum, line) => sum + Math.round(line.debit * 100), 0) || 0;
      const postedCredit = entry?.lines.filter(line => stockIds.has(String(line.accountId))).reduce((sum, line) => sum + Math.round(line.credit * 100), 0) || 0;
      const other = await mongoose.connection.collection('stocksourceaccounting').find({ orgId, postingId, status: 'Posted' }, { session }).toArray();
      if (!entry || postedDebit - other.reduce((sum, row) => sum + row.inventoryDebit, 0) < inventoryDebit || postedCredit - other.reduce((sum, row) => sum + row.inventoryCredit, 0) < inventoryCredit) throw fail('Selected posting does not have sufficient unassigned inventory debit/credit for this actual source');
    } else {
      const inventory = await ChartOfAccount.findOne({ _id: input.inventoryAccountId, orgId, accountType: 'Stock Asset', status: 'Active' }).session(session);
      const offsetTypes = input.kind === 'Historical' ? ['Equity'] : input.kind === 'Adjustment' ? ['Equity', 'Expense', 'Cost of Goods Sold'] : ['Expense'];
      const offset = await ChartOfAccount.findOne({ _id: input.offsetAccountId, orgId, accountType: { $in: offsetTypes }, status: 'Active' }).session(session);
      if (!inventory || !offset) throw fail('Select active workspace stock and an eligible source offset account');
      const lines = [{ accountId: String(inventory._id), debit: inventoryDebit / 100, credit: 0 }, { accountId: String(inventory._id), debit: 0, credit: inventoryCredit / 100 }];
      if (input.kind === 'Historical') lines.push({ accountId: String(offset._id), debit: 0, credit: inventoryDebit / 100 });
      else if (expenseDebit) lines.push({ accountId: String(offset._id), debit: Math.max(0, expenseDebit) / 100, credit: Math.max(0, -expenseDebit) / 100 });
      for (const charge of chargeMatches) lines.push({ accountId: charge.accountId, debit: 0, credit: charge.valueMinor / 100 });
      if (lines.some(line => line.debit || line.credit)) postingId = String((await LedgerService.postTransaction(orgId, String(id), 'StockSourceAdoption', date, lines, { session, currency }))._id);
    }
    const review = { _id: id, orgId, sourceKey, sourceId: input.sourceId, kind: input.kind, actorId, date, reason: input.reason.trim(), signature,
      postingId, chargeMatches, currency, inventoryDebit, inventoryCredit, expenseDebit, mode: input.mode, status: 'Posted' };
    await mongoose.connection.collection('stocksourceaccounting').insertOne(review, { session });
    if (input.kind === 'Adjustment') await InventoryAdjustment.updateOne({ _id: source._id, ...buildTenantFilter(orgId) }, { $set: { accountingStatus: 'Posted', postingId } }, { session });
    if (input.kind === 'Historical') await mongoose.connection.collection('historicalstockcostreviews').updateOne({ _id: source._id, orgId }, { $set: { accountingStatus: 'Reconciled', accountingReviewId: String(id) } }, { session });
    if (input.kind === 'Assembly') {
      await mongoose.connection.collection('inventoryassemblies').updateOne({ _id: source._id, orgId }, { $set: { accountingStatus: 'Posted', accountingReviewId: String(id) } }, { session });
      await WorkOrder.updateOne({ orgId, assemblyId: String(source._id) }, { $set: { accountingStatus: 'Posted' } }, { session });
    }
    return review;
  });
}

export async function reverseStockSourceAccounting(orgId: string, id: string, actorId: string, reason: string) {
  if (!mongoose.isValidObjectId(id) || !orgId || !actorId || typeof reason !== 'string' || !reason.trim() || reason.length > 1000) throw fail('Verified actor and reversal reason are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const review = await mongoose.connection.collection('stocksourceaccounting').findOne({ _id: new mongoose.Types.ObjectId(id), orgId }, { session });
    if (!review) throw fail('Source accounting review not found', 404);
    if (review.status === 'Reversed') return review;
    const date = new Date();
    if (review.mode === 'PostReviewedSource' && review.postingId) await LedgerService.voidTransaction(orgId, id, date, session);
    if (review.kind === 'Adjustment') await InventoryAdjustment.updateOne(scopedIdFilter(review.sourceId, orgId), { $set: { accountingStatus: 'Pending' }, $unset: { postingId: 1 } }, { session });
    if (review.kind === 'Historical') await mongoose.connection.collection('historicalstockcostreviews').updateOne({ _id: new mongoose.Types.ObjectId(review.sourceId), orgId }, { $set: { accountingStatus: 'Pending reconciliation' } }, { session });
    if (review.kind === 'Assembly') {
      await mongoose.connection.collection('inventoryassemblies').updateOne({ _id: new mongoose.Types.ObjectId(review.sourceId), orgId }, { $set: { accountingStatus: 'Pending' } }, { session });
      await WorkOrder.updateOne({ orgId, assemblyId: review.sourceId }, { $set: { accountingStatus: 'Pending' } }, { session });
    }
    await mongoose.connection.collection('stocksourceaccounting').updateOne({ _id: review._id, orgId }, { $set: { status: 'Reversed', reversal: { actorId, date, reason: reason.trim() } } }, { session });
    return { ...review, status: 'Reversed' };
  });
}
