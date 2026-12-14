import VendorCredit from '../models/VendorCredit';
import { createHash } from 'node:crypto';
import { validateCostAccountingDate } from './CostAccountingDate';
import InventoryCostCorrection from '../models/InventoryCostCorrection';
import InventoryChargeSource from '../models/InventoryChargeSource';
import { operationalChargeBudget } from './InventoryChargeSourceService';
import mongoose, { type ClientSession } from 'mongoose';
import LandedCost from '../models/LandedCost';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import InventoryCostRecognition from '../models/InventoryCostRecognition';
import Bill from '../models/Bill';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import LedgerEntry from '../../books/models/LedgerEntry';
import { LedgerService } from '../../books/services/ledgerService';
import { lockAccountingState } from '../../books/services/accountingState';
import { CurrencyService } from '../../books/services/currencyService';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';

// Date-only forms represent a business day, not an instant before every source on that day.
const businessDay = (date: Date) => date.toISOString().slice(0, 10);
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const minor = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 100)) || Math.abs(value * 100 - Math.round(value * 100)) > 0.000001)
    throw fail('Enter nonnegative charge amounts with at most two decimal places', 400);
  return Math.round(value * 100);
};
export async function sourceBudget(orgId: string, billId: string, clearingAccountId: string, currency: string, session?: ClientSession, allocationDate?: Date) {
  const bill = await Bill.findOne(scopedIdFilter(billId, orgId)).session(session || null);
  if (!bill || !['Open', 'Partially Paid', 'Paid'].includes(bill.status)) throw fail('Select an issued cost-source bill in this workspace');
  const entries = await LedgerEntry.find({ orgId, transactionId: billId, status: 'Posted', transactionType: 'Bill' }).session(session || null);
  if (entries.length !== 1 || entries[0].currency !== currency) throw fail('Reconcile the cost-source bill to one posted base-currency ledger entry');
  if (allocationDate && (businessDay(bill.billDate) > businessDay(allocationDate) || businessDay(entries[0].date) > businessDay(allocationDate))) throw fail('Allocate charges on or after the source bill posting date');
  const account = await ChartOfAccount.findOne({ _id: clearingAccountId, orgId, status: 'Active' }).session(session || null);
  if (!account || !/expense|cost.*goods|clearing|other current asset/i.test(account.accountType))
    throw fail('Select the posted expense or cost-clearing account from the source bill');
  const budget = entries[0].lines.filter(line => [String(account._id), account.accountName].includes(String(line.accountId)))
    .reduce((sum, line) => sum + minor(line.debit) - minor(line.credit), 0);
  const supplierCredits = await VendorCredit.find({ orgId, billId, status: { $in: ['Open', 'Closed'] } }).select('_id').session(session || null);
  const creditPostings = await LedgerEntry.find({ orgId, transactionType: 'VendorCredit', status: 'Posted', transactionId: { $in: supplierCredits.map(row => String(row._id)) } }).session(session || null);
  const creditedCosts = creditPostings.flatMap(row => row.lines).filter(line => [String(account._id), account.accountName].includes(String(line.accountId))).reduce((sum, line) => sum + minor(line.credit) - minor(line.debit), 0);
  const applied = await LandedCost.find({ orgId, billId, clearingAccountId, status: 'Applied' }).session(session || null);
  const production = await mongoose.connection.collection('stocksourceaccounting').find({ orgId, status: 'Posted', 'chargeMatches.billId': billId }, { session }).toArray();
  const productionUsed = production.flatMap(row => row.chargeMatches || []).filter(row => row.billId === billId && row.accountId === clearingAccountId).reduce((sum, row) => sum + row.valueMinor, 0);
  const corrections = await InventoryCostCorrection.find({ orgId, billId, clearingAccountId, status: 'Applied' }).session(session || null);
  const referenced = corrections.flatMap(row => row.reversesLandedCostId ? [row.reversesLandedCostId] : []);
  const closedParents = await LandedCost.find({ orgId, _id: { $in: referenced }, status: 'Cancelled' }).select('_id').session(session || null);
  const closed = new Set(closedParents.map(row => String(row._id)));
  const correctionUse = corrections.filter(row => !row.reversesLandedCostId || !closed.has(String(row.reversesLandedCostId))).reduce((sum, row) => sum + row.amountMinor, 0);
  return budget - creditedCosts - applied.reduce((sum, doc) => sum + minor(doc.totalCharges), 0) - productionUsed - correctionUse;
}
async function resolveCostAccount(orgId: string, type: string, name: string, session: ClientSession) {
  const accounts = await ChartOfAccount.find({ orgId, status: 'Active', $or: [{ systemAccountType: name }, { accountName: name, accountType: type }] }).session(session || null);
  if (accounts.length > 1) throw fail('Reconcile ambiguous cost account mapping: ' + name);
  if (accounts[0]) return String(accounts[0]._id);
  const account = new ChartOfAccount({ orgId, accountType: type, accountName: name, systemAccountType: name, isSystemAccount: true });
  await account.save({ session }); return String(account._id);
}

export async function createLandedCostDraft(orgId: string, actorId: string, input: any) {
  if (!orgId || !actorId) throw fail('Authenticated workspace and actor are required', 401);
  if (typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200) throw fail('A stable request ID is required', 400);
  const operational = input.sourceMode === 'Operational';
  if (operational ? !mongoose.isValidObjectId(input.chargeSourceId) : (!mongoose.isValidObjectId(input.billId) || !mongoose.isValidObjectId(input.clearingAccountId))) throw fail('Select a source bill and its clearing account', 400);
  if (!Array.isArray(input.charges) || !input.charges.length || input.charges.length > 50 || !Array.isArray(input.items) || !input.items.length || input.items.length > 100)
    throw fail('Select source cost layers and at least one actual charge', 400);
  const totalMinor = input.charges.reduce((sum: number, charge: any) => sum + minor(charge.amount), 0);
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) throw fail('Total landed charges must be positive', 400);
  const basis = input.allocationBasis;
  if (!['Quantity', 'Value', 'Weight'].includes(basis)) throw fail('Select an allocation basis', 400);
  const date = input.date ? new Date(input.date) : new Date();
  if (!Number.isFinite(+date)) throw fail('Enter a valid allocation date', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const currency = await CurrencyService.getBaseCurrency(orgId);
    const layers = [];
    const seen = new Set<string>();
    for (const entry of input.items) {
      const id = String(entry.costLayerId || '');
      if (!mongoose.isValidObjectId(id) || seen.has(id)) throw fail('Select each cost layer once', 400);
      seen.add(id);
      const layer = await InventoryCostLayer.findOne({ _id: id, orgId }).session(session || null);
      if (!layer || layer.currency !== currency || businessDay(layer.date) > businessDay(date)) throw fail('Select an available cost layer dated on or before the allocation');
      const weight = basis === 'Weight' ? entry.weight : undefined;
      if (basis === 'Weight' && (typeof weight !== 'number' || !Number.isFinite(weight) || weight <= 0)) throw fail('Record actual positive weight for each selected source layer', 400);
      layers.push({ layer, weight, basisValue: basis === 'Quantity' ? layer.quantity : basis === 'Weight' ? layer.quantity * weight : layer.originalValueMinor });
    }
    const totalBasis = layers.reduce((sum, entry) => sum + entry.basisValue, 0);
    if (!Number.isFinite(totalBasis) || totalBasis <= 0) throw fail('The selected allocation basis has no positive source value');
    let amountLeft = totalMinor, basisLeft = totalBasis;
    const items = layers.map(({ layer, weight, basisValue }, index) => {
      const amount = index === layers.length - 1 ? amountLeft : Math.round(amountLeft * basisValue / basisLeft);
      amountLeft -= amount; basisLeft -= basisValue;
      return { item: layer.itemId, costLayerId: layer._id, quantity: layer.quantity, weight,
        originalUnitRate: layer.originalValueMinor / 100 / layer.quantity, totalOriginalValue: layer.originalValueMinor / 100,
        allocatedLandedCost: amount / 100, newUnitCost: (layer.originalValueMinor + amount) / 100 / layer.quantity };
    });
    const previous = await LandedCost.findOne({ orgId, requestId: input.requestId }).session(session || null);
    if (previous) {
      const signature = (rows: any[]) => JSON.stringify(rows.map(row => [String(row.costLayerId), minor(row.allocatedLandedCost), basis === 'Weight' ? row.weight : null]));
      if ((previous.sourceMode || 'Bill') !== (operational ? 'Operational' : 'Bill') ||
        (operational ? String(previous.chargeSourceId) !== input.chargeSourceId : (String(previous.billId) !== input.billId || String(previous.clearingAccountId) !== input.clearingAccountId)) ||
        (input.date && +previous.date !== +date) || previous.allocationBasis !== basis || signature(previous.items) !== signature(items) ||
        JSON.stringify(previous.charges.map((charge: any) => [charge.chargeType, charge.amount, charge.notes || ''])) !==
        JSON.stringify(input.charges.map((charge: any) => [charge.chargeType, charge.amount, charge.notes || '']))) throw fail('This request ID already has a different landed-cost draft');
      return previous;
    }
    if ((operational ? await operationalChargeBudget(orgId, input.chargeSourceId, currency, date, session) : await sourceBudget(orgId, input.billId, input.clearingAccountId, currency, session, date)) < totalMinor)
      throw fail('Landed charges exceed the unallocated posted cost on the source bill');
    const id = new mongoose.Types.ObjectId();
    return new LandedCost({ _id: id, orgId, companyId: orgId, requestId: input.requestId, landedCostNumber: 'LC-' + String(id).slice(-12).toUpperCase(),
      date, currency, sourceMode: operational ? 'Operational' : 'Bill', chargeSourceId: operational ? input.chargeSourceId : undefined,
      billId: operational ? undefined : input.billId, clearingAccountId: operational ? undefined : input.clearingAccountId, allocationBasis: basis,
      charges: input.charges.map((charge: any) => ({ chargeType: charge.chargeType, amount: charge.amount, notes: charge.notes, vendorName: charge.vendorName })),
      totalCharges: totalMinor / 100, items, status: 'Draft', notes: input.notes, createdBy: actorId }).save({ session });
  });
}

export async function applyLandedCostDraft(orgId: string, id: string, actorId: string) {
  if (!orgId || !actorId) throw fail('Authenticated workspace and actor are required', 401);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const doc = await LandedCost.findOne(scopedIdFilter(id, orgId)).session(session || null);
    if (!doc) throw fail('Landed cost not found', 404);
    if (doc.status === 'Applied') return doc;
    const operational = doc.sourceMode === 'Operational';
    if (doc.status !== 'Draft' || (operational ? !doc.chargeSourceId : (!doc.billId || !doc.clearingAccountId)) || !doc.currency) throw fail('Reconcile this legacy allocation to source layers and a posted charge bill');
    if (await CurrencyService.getBaseCurrency(orgId) !== doc.currency) throw fail('Reconcile the allocation currency');
    if ((operational ? await operationalChargeBudget(orgId, String(doc.chargeSourceId), doc.currency, doc.date, session) : await sourceBudget(orgId, String(doc.billId), String(doc.clearingAccountId), doc.currency, session, doc.date)) < minor(doc.totalCharges)) throw fail('Source bill charges are already allocated');
    let inventoryMinor = 0, consumedMinor = 0;
    for (const line of doc.items as any[]) {
      const layer = await InventoryCostLayer.findOne({ _id: line.costLayerId, orgId, itemId: line.item }).session(session || null);
      if (!layer || layer.quantity !== line.quantity || layer.currency !== doc.currency) throw fail('Source cost layer changed; review this draft');
      if (await InventoryCostMovement.exists({ orgId, itemId: layer.itemId, date: { $gte: new Date(+new Date(doc.date.toISOString().slice(0, 10)) + 86400000) } }).session(session || null)) throw fail('Reconcile later inventory issues before backdating landed cost');
      const amount = minor(line.allocatedLandedCost);
      line.inventoryMinor = Math.round(amount * layer.remainingQty / layer.quantity); line.consumedMinor = amount - line.inventoryMinor;
      line.remainingValueBefore = layer.remainingValueMinor;
      if (layer.valuationCeilingMinor != null) layer.valuationCeilingMinor += line.inventoryMinor;
      layer.remainingValueMinor += line.inventoryMinor; layer.revision++;
      line.layerRevisionAfter = layer.revision; await layer.save({ session });
      const issues = await InventoryCostMovement.find({ orgId, 'allocations.layerId': layer._id, reversedAt: { $exists: false } }).sort({ date: 1, _id: 1 }).session(session || null);
      if (issues.some(issue => issue.sourceType !== 'Shipment')) throw fail('This layer has transfer, supplier-return or production consumption. Use its current carrying-cost layer or reconcile subsequent movements before allocating charges');
      if (issues.some(issue => (issue.returnedQuantity || 0) > 0)) throw fail('Reconcile returned shipment costs before allocating later landed charges');
      const quantities = issues.map(issue => issue.allocations.filter(entry => String(entry.layerId) === String(layer._id)).reduce((sum, entry) => sum + (entry.quantity || 0), 0));
      const issuedQuantity = quantities.reduce((sum, quantity) => sum + quantity, 0);
      if (Math.abs(issuedQuantity - (layer.quantity - layer.remainingQty)) > 1e-8) throw fail('Reconcile the source-layer consumption history before allocating landed cost');
      const recognitions = await InventoryCostRecognition.find({ orgId, status: 'Posted', 'allocations.movementId': { $in: issues.map(issue => issue._id) } }).session(session || null);
      let chargeLeft = line.consumedMinor, quantityLeft = issuedQuantity;
      let expense = 0;
      for (const [index, issue] of issues.entries()) {
        const allocated = index === issues.length - 1 ? chargeLeft : Math.round(chargeLeft * quantities[index] / quantityLeft);
        chargeLeft -= allocated; quantityLeft -= quantities[index];
        const recognizedQuantity = recognitions.flatMap(record => record.allocations).filter(entry => String(entry.movementId) === String(issue._id))
          .reduce((sum, entry) => sum + (entry.quantity || 0), 0);
        const recognizedExpense = Math.round(allocated * recognizedQuantity / issue.quantity);
        expense += recognizedExpense;
        const matching = recognitions.filter(record => record.allocations.some(entry => String(entry.movementId) === String(issue._id)));
        let expenseLeft = recognizedExpense, recognizedLeft = recognizedQuantity;
        for (const [recordIndex, record] of matching.entries()) {
          const units = record.allocations.filter(entry => String(entry.movementId) === String(issue._id)).reduce((sum, entry) => sum + (entry.quantity || 0), 0);
          const valueMinor = recordIndex === matching.length - 1 ? expenseLeft : Math.round(expenseLeft * units / recognizedLeft);
          expenseLeft -= valueMinor; recognizedLeft -= units;
          record.costAdjustments.push({ landedCostId: String(doc._id), movementId: issue._id, valueMinor, active: true });
          await record.save({ session });
        }
        issue.costAdjustments.push({ landedCostId: String(doc._id), valueMinor: allocated, active: true });
        await issue.save({ session });
      }
      inventoryMinor += line.inventoryMinor + line.consumedMinor - expense; consumedMinor += expense;
    }
    doc.inventoryAccountingMinor = inventoryMinor; doc.expenseAccountingMinor = consumedMinor;
    if (!operational) {
      const posting = await postAllocationAccounting(orgId, doc, doc.date, session);
      doc.postingId = posting._id; doc.accountingStatus = 'Posted';
    } else doc.accountingStatus = 'Pending';
    doc.status = 'Applied'; doc.appliedAt = new Date(); doc.appliedBy = actorId;
    doc.markModified('items'); return doc.save({ session });
  });
}

export async function reverseLandedCost(orgId: string, id: string, actorId: string, reason: string, date: Date) {
  if (!orgId || !actorId) throw fail('Authenticated workspace and actor are required', 401);
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 500 || !Number.isFinite(+date)) throw fail('Enter a reversal date and reason', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const doc = await LandedCost.findOne(scopedIdFilter(id, orgId)).session(session || null);
    if (!doc) throw fail('Landed cost not found', 404);
    if (doc.reversal?.date) return doc;
    const amendments = await InventoryCostCorrection.find({ orgId, reversesLandedCostId: doc._id, status: 'Applied' }).session(session || null);
    if (doc.status === 'Applied' && amendments.length && amendments.reduce((sum, row) => sum + row.amountMinor, 0) === -minor(doc.totalCharges)) {
      if (date < doc.date || amendments.some(row => row.date > date)) throw fail('Close the amended allocation on or after its correction dates');
      doc.status = 'Cancelled'; doc.reversal = { date, reason: reason.trim(), actorId, postingId: amendments[amendments.length - 1].postingId };
      return doc.save({ session });
    }
    if (doc.status !== 'Applied' || (doc.sourceMode !== 'Operational' && !doc.postingId) || (date < doc.date || (doc.accountingAdoption?.date && date < doc.accountingAdoption.date))) throw fail('Reverse an applied allocation on or after its posting date');
    const issues = await InventoryCostMovement.find({ orgId, costAdjustments: { $elemMatch: { landedCostId: id, active: true } } }).session(session || null);
    if (issues.some(issue => (issue.returnedQuantity || 0) > 0)) throw fail('Reconcile subsequent customer returns before reversing their landed charges');
    const recognitions = await InventoryCostRecognition.find({ orgId, status: 'Posted', 'allocations.movementId': { $in: issues.map(issue => issue._id) } }).session(session || null);
    if (recognitions.some(record => !record.costAdjustments.some(entry => entry.active && entry.landedCostId === id)))
      throw fail('Void subsequent shipment cost recognition before reversing its landed charges');
    for (const line of doc.items as any[]) {
      const layer = await InventoryCostLayer.findOne({ _id: line.costLayerId, orgId }).session(session || null);
      if (!layer || layer.revision !== line.layerRevisionAfter || layer.remainingValueMinor - line.inventoryMinor !== line.remainingValueBefore)
        throw fail('Later cost activity exists. Reconcile subsequent issues and cost allocations before reversing this allocation');
      if (layer.valuationCeilingMinor != null) layer.valuationCeilingMinor -= line.inventoryMinor;
      layer.remainingValueMinor = line.remainingValueBefore; layer.revision++; await layer.save({ session });
    }
    const posting = doc.postingId ? await LedgerService.voidTransaction(orgId, String(doc._id), date, session) : null;
    if (doc.postingId && !posting) throw fail('Original landed-cost posting is unavailable');
    doc.status = 'Cancelled'; doc.reversal = { date, reason: reason.trim(), actorId, postingId: posting?._id as mongoose.Types.ObjectId | undefined };
    for (const issue of issues) {
      issue.costAdjustments.forEach(entry => { if (entry.landedCostId === id) entry.active = false; });
      await issue.save({ session });
    }
    for (const record of recognitions) {
      record.costAdjustments.forEach(entry => { if (entry.landedCostId === id) entry.active = false; });
      await record.save({ session });
    }
    return doc.save({ session });
  });
}

async function postAllocationAccounting(orgId: string, doc: any, date: Date, session: ClientSession) {
  const lines: { accountId: string; debit?: number; credit?: number }[] = [{ accountId: String(doc.clearingAccountId), credit: doc.totalCharges }];
  const targets = doc.get?.('accountingAdoption')?.targets || [];
  if (targets.length) {
    const buckets = new Map<string, number>();
    for (const target of targets) {
      const bucket = ['Layer', 'UnbilledShipment'].includes(target.kind) ? target.custody === 'Transit' ? 'Inventory In-Transit' : 'Inventory Asset' : target.kind === 'RecognizedShipment' ? 'Cost of Goods Sold' : target.kind === 'ProductionScrap' ? 'Manufacturing Scrap Expense' : target.kind === 'SupplierReturn' ? 'Supplier Return Carrying Cost Difference' : 'Inventory Write-off Expense';
      buckets.set(bucket, (buckets.get(bucket) || 0) + target.amountMinor);
    }
    for (const [name, value] of buckets) lines.push({ accountId: await resolveCostAccount(orgId, ['Inventory Asset', 'Inventory In-Transit'].includes(name) ? 'Stock Asset' : name === 'Cost of Goods Sold' ? 'Cost of Goods Sold' : 'Expense', name, session), debit: value / 100 });
  } else {
    if (doc.inventoryAccountingMinor) lines.push({ accountId: await resolveCostAccount(orgId, 'Stock Asset', 'Inventory Asset', session), debit: doc.inventoryAccountingMinor / 100 });
    if (doc.expenseAccountingMinor) lines.push({ accountId: await resolveCostAccount(orgId, 'Cost of Goods Sold', 'Cost of Goods Sold', session), debit: doc.expenseAccountingMinor / 100 });
  }
  return LedgerService.postTransaction(orgId, String(doc._id), 'LandedCost', date, lines, { session, currency: doc.currency });
}

export async function adoptOperationalLandedCost(orgId: string, id: string, actorId: string, input: any) {
  if (!orgId || !actorId || !mongoose.isValidObjectId(input.billId) || !mongoose.isValidObjectId(input.clearingAccountId)) throw fail('Verified actor and actual posted source bill/account are required', 400);
  const date = new Date(input.date);
  if (!Number.isFinite(+date)) throw fail('Enter an accounting adoption date', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const doc = await LandedCost.findOne(scopedIdFilter(id, orgId)).session(session || null);
    if (!doc || doc.sourceMode !== 'Operational' || doc.status !== 'Applied') throw fail('Select an applied operational landed-cost allocation');
    const signature = createHash('sha256').update(JSON.stringify([input.billId, input.clearingAccountId, input.date, input.version || null, input.targets || null, input.reason || null])).digest('hex');
    if (doc.postingId) {
      if (doc.get('accountingAdoption')?.signature && doc.get('accountingAdoption').signature !== signature) throw fail('This allocation already has different saved accounting review details');
      if (String(doc.billId) !== input.billId || String(doc.clearingAccountId) !== input.clearingAccountId || +doc.accountingAdoption?.date !== +date) throw fail('This allocation is already reconciled to another source bill');
      return doc;
    }
    validateCostAccountingDate(date, [doc.date]);
    if (businessDay(date) < businessDay(doc.date) || await CurrencyService.getBaseCurrency(orgId) !== doc.currency) throw fail('Reconcile allocation currency and adoption date');
    if (await sourceBudget(orgId, input.billId, input.clearingAccountId, doc.currency, session, date) < minor(doc.totalCharges)) throw fail('Source bill has insufficient unallocated posted charges');
    if (!Number.isSafeInteger(doc.inventoryAccountingMinor) || !Number.isSafeInteger(doc.expenseAccountingMinor) || doc.inventoryAccountingMinor + doc.expenseAccountingMinor !== minor(doc.totalCharges)) throw fail('Reconcile the original operational cost split before accounting adoption');
    let reviewedTargets: any[] = [];
    {
      const { previewCostCorrectionGraph } = await import('./InventoryCostCorrectionService');
      const graph = await previewCostCorrectionGraph(orgId, (doc.items as any[]).map(line => String(line.costLayerId)), session);
      if (input.version !== graph.version || !Array.isArray(input.targets) || !input.targets.length || input.targets.length > 1000 || typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 1000) throw fail('Review current descendant positions, their exact charge allocation and evidence before accounting adoption');
      const seen = new Set<string>(); let total = 0, inventory = 0, expense = 0;
      reviewedTargets = input.targets.map((row: any) => {
        const key = [row.kind, row.id, row.recognitionId || ''].join(':');
        const target = graph.targets.find(entry => entry.kind === row.kind && entry.id === row.id && (entry.recognitionId || '') === (row.recognitionId || ''));
        if (!target || seen.has(key) || !Number.isSafeInteger(row.amountMinor) || row.amountMinor <= 0 || row.amountMinor > (target.availableValueMinor || 0)) throw fail('Allocate actual source cost once to each reviewed current target');
        validateCostAccountingDate(date, [target.activityDate]);
        seen.add(key); total += row.amountMinor;
        if (['Layer', 'UnbilledShipment'].includes(row.kind)) inventory += row.amountMinor; else expense += row.amountMinor;
        return { ...target, amountMinor: row.amountMinor };
      });
      if (!Number.isSafeInteger(total) || total !== minor(doc.totalCharges)) throw fail('Reviewed current allocations must equal the original operational charge');
      doc.inventoryAccountingMinor = inventory; doc.expenseAccountingMinor = expense;
    }
    const source = await InventoryChargeSource.findOne({ _id: doc.chargeSourceId, orgId }).session(session || null);
    const bill = await Bill.findOne(scopedIdFilter(input.billId, orgId)).session(session || null);
    if (!source || !bill || String(source.vendorId) !== String(bill.vendorId)) throw fail('Select a source bill from the original charge supplier');
    doc.billId = input.billId; doc.clearingAccountId = input.clearingAccountId;
    doc.set('accountingAdoption', { date, actorId, reason: input.reason?.trim(), version: input.version, targets: reviewedTargets, signature });
    const posting = await postAllocationAccounting(orgId, doc, date, session);
    doc.postingId = posting._id; doc.accountingStatus = 'Posted'; doc.set('accountingAdoption', { date, actorId, reason: input.reason?.trim(), version: input.version, targets: reviewedTargets, signature });
    return doc.save({ session });
  });
}
