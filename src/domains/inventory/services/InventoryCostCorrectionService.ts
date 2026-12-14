import { validateCostAccountingDate } from './CostAccountingDate';
import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import InventoryCostCorrection from '../models/InventoryCostCorrection';
import InventoryCostLayer from '../models/InventoryCostLayer';
import InventoryCostMovement from '../models/InventoryCostMovement';
import InventoryCostRecognition from '../models/InventoryCostRecognition';
import LandedCost from '../models/LandedCost';
import { sourceBudget } from './LandedCostService';
import { lockAccountingState } from '../../books/services/accountingState';
import { CurrencyService } from '../../books/services/currencyService';
import { ChartOfAccount } from '../../books/models/ChartOfAccount';
import { LedgerService } from '../../books/services/ledgerService';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const movementValue = (movement: any) => movement.valueMinor + movement.costAdjustments.filter((row: any) => row.active).reduce((sum: number, row: any) => sum + row.valueMinor, 0);
type Target = { custody?: string; activityDate?: string; kind: string; id: string; recognitionId?: string; amountMinor?: number; snapshot: string; label?: string; availableValueMinor?: number; quantity?: number };

export async function previewCostCorrectionGraph(orgId: string, roots: string[], session?: ClientSession) {
  if (!orgId || !Array.isArray(roots) || !roots.length || roots.length > 100 || new Set(roots).size !== roots.length || roots.some(id => !mongoose.isValidObjectId(id))) throw fail('Select up to 100 distinct actual cost source layers', 400);
  const [layers, movements, recognitions, assemblies] = await Promise.all([
    InventoryCostLayer.find({ orgId }).session(session || null), InventoryCostMovement.find({ orgId }).session(session || null),
    InventoryCostRecognition.find({ orgId, status: 'Posted' }).session(session || null),
    mongoose.connection.collection('inventoryassemblies').find({ orgId }, { session }).toArray(),
  ]);
  const layerMap = new Map(layers.map(layer => [String(layer._id), layer]));
  if (roots.some(id => !layerMap.has(id))) throw fail('A source layer is unavailable in this workspace', 404);
  // Traverse actual physical lineage. WAC additionally includes its shared item
  // pool; a reviewer must allocate monetary corrections rather than guess FIFO.
  const queue = [...roots], allowedLayers = new Set(roots), allowedMovements = new Set<string>();
  const movementByLayer = new Map<string, typeof movements>();
  for (const movement of movements) for (const allocation of movement.allocations) {
    const id = String(allocation.layerId), rows = movementByLayer.get(id) || []; rows.push(movement); movementByLayer.set(id, rows);
  }
  const children = new Map<string, string[]>();
  for (const layer of layers) {
    const parents = [...(layer.parentMovementId ? [String(layer.parentMovementId)] : []), ...layer.returnAllocations.flatMap(row => row.movementId ? [String(row.movementId)] : [])];
    for (const parent of parents) { const rows = children.get(parent) || []; rows.push(String(layer._id)); children.set(parent, rows); }
  }
  for (const assembly of assemblies) for (const consumed of assembly.consumptions || []) {
    const rows = children.get(consumed.movementId) || []; rows.push(assembly.layerId); children.set(consumed.movementId, rows);
  }
  const itemMethods = await mongoose.connection.collection('products').find({ _id: { $in: roots.map(id => layerMap.get(id)!.itemId) } }, { session, projection: { valuationMethod: 1 } }).toArray();
  const wacItems = new Set(itemMethods.filter(item => item.valuationMethod === 'WAC').map(item => String(item._id)));
  for (const layer of layers) if (wacItems.has(String(layer.itemId)) && !allowedLayers.has(String(layer._id))) { allowedLayers.add(String(layer._id)); queue.push(String(layer._id)); }
  for (let index = 0; index < queue.length; index++) {
    if (queue.length > 30000) throw fail('Narrow the source graph before reviewing more than 30,000 connected layers');
    for (const movement of movementByLayer.get(queue[index]) || []) {
      allowedMovements.add(String(movement._id));
      for (const child of children.get(String(movement._id)) || []) if (!allowedLayers.has(child)) { allowedLayers.add(child); queue.push(child); }
    }
  }
  const currency = await CurrencyService.getBaseCurrency(orgId);
  if ([...allowedLayers].some(id => layerMap.get(id)?.currency !== currency) || movements.some(row => allowedMovements.has(String(row._id)) && row.currency !== currency)) throw fail('Reconcile mixed-currency cost provenance before allocating a correction');
  const activity = (...values: (Date | string | undefined)[]) => new Date(Math.max(...values.filter(Boolean).map(value => +new Date(value!)))).toISOString();
  const targets: Target[] = [];
  for (const id of allowedLayers) {
    const layer = layerMap.get(id);
    if (!layer || layer.remainingQty <= 0) continue;
    targets.push({ custody: layer.custody || 'Storage', activityDate: activity(layer.updatedAt, layer.date), kind: 'Layer', id, label: `${layer.sourceType} / ${layer.sourceId} / ${layer.custody || 'Storage'}`, quantity: layer.remainingQty,
      availableValueMinor: layer.remainingValueMinor, snapshot: hash([layer.revision, layer.remainingQty, layer.remainingValueMinor]) });
  }
  for (const movement of movements.filter(row => allowedMovements.has(String(row._id)) && !row.reversedAt)) {
    const id = String(movement._id), effective = movementValue(movement), currentQuantity = movement.quantity - (movement.returnedQuantity || 0);
    const records = recognitions.filter(record => record.allocations.some(row => String(row.movementId) === id));
    let recognizedValue = 0, recognizedQuantity = 0;
    for (const record of records) {
      const allocated = record.allocations.filter(row => String(row.movementId) === id), returned = record.returns.filter(row => row.active && String(row.movementId) === id);
      const amount = allocated.reduce((sum, row) => sum + (row.valueMinor || 0), 0) + record.costAdjustments.filter(row => row.active && String(row.movementId) === id).reduce((sum, row) => sum + (row.valueMinor || 0), 0) - returned.reduce((sum, row) => sum + (row.valueMinor || 0), 0);
      const quantity = allocated.reduce((sum, row) => sum + (row.quantity || 0), 0) - returned.reduce((sum, row) => sum + (row.quantity || 0), 0);
      recognizedValue += amount; recognizedQuantity += quantity;
      if (quantity > 0) targets.push({ activityDate: activity(movement.updatedAt, record.updatedAt, movement.date), kind: 'RecognizedShipment', id, recognitionId: String(record._id), label: `Invoice ${record.invoiceId} / movement ${id}`,
        quantity, availableValueMinor: amount, snapshot: hash([movement.updatedAt, record.updatedAt, amount, quantity]) });
    }
    if (movement.sourceType === 'Shipment' && currentQuantity - recognizedQuantity > 1e-9) targets.push({ activityDate: activity(movement.updatedAt, movement.date, ...records.map(record => record.updatedAt)), kind: 'UnbilledShipment', id, label: `Unbilled shipment ${movement.sourceId}`,
      quantity: currentQuantity - recognizedQuantity, availableValueMinor: effective - (movement.returnedValueMinor || 0) - recognizedValue,
      snapshot: hash([movement.updatedAt, records.map(record => record.updatedAt), effective, recognizedValue]) });
    if (['SupplierReturn', 'ReturnWriteOff', 'StockAdjustment'].includes(movement.sourceType)) targets.push({ activityDate: activity(movement.updatedAt, movement.date), kind: movement.sourceType, id, label: `${movement.sourceType} ${movement.sourceId}`,
      quantity: movement.quantity, availableValueMinor: effective, snapshot: hash([movement.updatedAt, effective]) });
  }
  for (const assembly of assemblies.filter(record => !record.reversal && record.scrapQuantity > 0 && record.consumptions.some((row: any) => allowedMovements.has(row.movementId)))) {
    const value = assembly.scrapValueMinor + (assembly.costAdjustments || []).reduce((sum: number, row: any) => sum + row.scrapMinor, 0);
    targets.push({ activityDate: activity(assembly.date, assembly.updatedAt, ...(assembly.costAdjustments || []).map((row: any) => row.date)), kind: 'ProductionScrap', id: String(assembly._id), label: `Production scrap ${assembly._id}`, quantity: assembly.scrapQuantity, availableValueMinor: value, snapshot: hash([assembly, value]) });
  }
  return { currency, roots, targets, version: hash(targets), allocation: wacItems.size ? 'Reviewed WAC pool and actual descendant allocation' : 'Reviewed actual source/descendant allocation' };
}

async function resolveCorrectionSource(orgId: string, input: any, session: ClientSession) {
  let roots = input.rootLayerIds, billId = input.billId, clearingAccountId = input.clearingAccountId;
  if (input.reversesLandedCostId) {
    const original = await LandedCost.findOne({ ...scopedIdFilter(input.reversesLandedCostId, orgId), status: 'Applied', postingId: { $exists: true } }).session(session);
    if (!original) throw fail('Select an actual financially posted landed-cost allocation to amend');
    roots = original.items.map((row: any) => String(row.costLayerId)); billId = String(original.billId); clearingAccountId = String(original.clearingAccountId);
    const amended = await InventoryCostCorrection.find({ orgId, reversesLandedCostId: original._id, status: 'Applied' }).session(session);
    const available = Math.round(original.totalCharges * 100) + amended.reduce((sum, row) => sum + row.amountMinor, 0);
    if (input.amountMinor >= 0 || -input.amountMinor > available) throw fail('Negative amendment exceeds the original remaining allocated charge');
  } else if (input.reversesCorrectionId) {
    const original = await InventoryCostCorrection.findOne({ _id: input.reversesCorrectionId, orgId, status: 'Applied', amountMinor: { $gt: 0 } }).session(session);
    if (!original) throw fail('Select an actual positive applied correction to amend');
    roots = original.rootLayerIds.map(String); billId = String(original.billId); clearingAccountId = String(original.clearingAccountId);
    const amended = await InventoryCostCorrection.find({ orgId, reversesCorrectionId: original._id, status: 'Applied' }).session(session);
    if (input.amountMinor >= 0 || -input.amountMinor > original.amountMinor + amended.reduce((sum, row) => sum + row.amountMinor, 0)) throw fail('Negative amendment exceeds the original correction');
  } else if (input.amountMinor <= 0) throw fail('A negative correction must identify its actual original allocation');
  return { roots, billId, clearingAccountId };
}

export async function createCostCorrection(orgId: string, actorId: string, input: any) {
  if (!orgId || !actorId || typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.length > 200 || typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 1000 ||
      !Number.isSafeInteger(input.amountMinor) || !input.amountMinor || !Array.isArray(input.targets) || !input.targets.length || input.targets.length > 1000 || !Number.isFinite(+new Date(input.date))) throw fail('Provide actual source, signed minor-unit amount, reviewed targets, date, evidence/reason and request ID', 400);
  const fingerprint = hash(input);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const previous = await InventoryCostCorrection.findOne({ orgId, requestId: input.requestId }).session(session);
    if (previous) { if (previous.fingerprint !== fingerprint) throw fail('This request ID belongs to different correction details'); return previous; }
    const source = await resolveCorrectionSource(orgId, input, session), graph = await previewCostCorrectionGraph(orgId, source.roots, session);
    if (graph.version !== input.version) throw fail('Cost positions changed; refresh the actual descendant preview');
    const seen = new Set<string>();
    let sum = 0;
    const targets = input.targets.map((row: any) => {
      const key = [row.kind, row.id, row.recognitionId || ''].join(':');
      const actual = graph.targets.find(target => target.kind === row.kind && target.id === row.id && (target.recognitionId || '') === (row.recognitionId || ''));
      if (!actual || seen.has(key) || !Number.isSafeInteger(row.amountMinor) || row.amountMinor === 0 || Math.sign(row.amountMinor) !== Math.sign(input.amountMinor) || (row.amountMinor < 0 && -row.amountMinor > (actual.availableValueMinor || 0))) throw fail('Select each actual available target once with a valid reviewed signed carrying amount', 400);
      validateCostAccountingDate(new Date(input.date), [actual.activityDate]);
      seen.add(key); sum += row.amountMinor;
      return { kind: row.kind, id: row.id, recognitionId: row.recognitionId, amountMinor: row.amountMinor, snapshot: actual.snapshot };
    });
    if (!Number.isSafeInteger(sum) || sum !== input.amountMinor) throw fail('Reviewed target amounts must exactly equal the actual source correction amount');
    if (!mongoose.isValidObjectId(source.billId) || !mongoose.isValidObjectId(source.clearingAccountId)) throw fail('Select the actual posted bill and cost account', 400);
    if (input.amountMinor > 0 && await sourceBudget(orgId, source.billId, source.clearingAccountId, graph.currency, session, new Date(input.date)) < input.amountMinor) throw fail('Actual posted source cost is already allocated');
    return new InventoryCostCorrection({ orgId, requestId: input.requestId, fingerprint, rootLayerIds: source.roots, billId: source.billId, clearingAccountId: source.clearingAccountId,
      reversesLandedCostId: input.reversesLandedCostId, reversesCorrectionId: input.reversesCorrectionId, currency: graph.currency, amountMinor: sum, date: new Date(input.date), reason: input.reason.trim(), targets, createdBy: actorId }).save({ session });
  });
}

export async function applyCostCorrection(orgId: string, id: string, actorId: string) {
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const doc = await InventoryCostCorrection.findOne({ _id: id, orgId }).session(session);
    if (!doc) throw fail('Cost correction not found', 404);
    if (doc.status === 'Applied') return doc;
    await resolveCorrectionSource(orgId, { ...doc.toObject(), rootLayerIds: doc.rootLayerIds.map(String) }, session);
    const graph = await previewCostCorrectionGraph(orgId, doc.rootLayerIds.map(String), session);
    if (graph.currency !== doc.currency) throw fail('Reconcile the saved correction currency');
    if (doc.amountMinor > 0 && await sourceBudget(orgId, String(doc.billId), String(doc.clearingAccountId), doc.currency, session, doc.date) < doc.amountMinor) throw fail('Actual source cost has been allocated since this draft');
    for (const target of doc.targets) if (graph.targets.find(row => row.kind === target.kind && row.id === target.id && (row.recognitionId || '') === (target.recognitionId || ''))?.snapshot !== target.snapshot) throw fail('A target carrying position changed; create a refreshed correction draft');
    validateCostAccountingDate(doc.date, doc.targets.map((target: { kind: string; id: string; recognitionId?: string }) => graph.targets.find(row => row.kind === target.kind && row.id === target.id && (row.recognitionId || '') === (target.recognitionId || ''))?.activityDate));
    const totals = new Map<string, number>();
    const add = (key: string, amount: number) => totals.set(key, (totals.get(key) || 0) + amount);
    for (const target of doc.targets) {
      const amount = target.amountMinor;
      if (target.kind === 'Layer') {
        const layer = await InventoryCostLayer.findOne({ _id: target.id, orgId }).session(session);
        if (!layer || layer.remainingQty <= 0 || layer.remainingValueMinor + amount < 0) throw fail('Reconcile target layer before correcting value');
        if (layer.valuationCeilingMinor != null) { if (layer.valuationCeilingMinor + amount < 0) throw fail('Source correction would make the original carrying ceiling negative'); layer.valuationCeilingMinor += amount; }
        layer.remainingValueMinor += amount; layer.revision++;
        layer.costAdjustments.push({ correctionId: id, valueMinor: amount }); await layer.save({ session });
        add(layer.custody === 'Transit' ? 'Inventory In-Transit' : 'Inventory Asset', amount);
      } else if (target.kind === 'ProductionScrap') {
        await mongoose.connection.collection('inventoryassemblies').updateOne({ _id: new mongoose.Types.ObjectId(target.id), orgId }, { $push: { costAdjustments: { correctionId: id, scrapMinor: amount, date: doc.date } } } as any, { session });
        add('Manufacturing Scrap Expense', amount);
      } else {
        const movement = await InventoryCostMovement.findOne({ _id: target.id, orgId }).session(session);
        if (!movement) throw fail('Original cost movement is unavailable');
        movement.costAdjustments.push({ landedCostId: 'CC:' + id, valueMinor: amount, active: true }); await movement.save({ session });
        if (target.kind === 'RecognizedShipment') {
          const recognition = await InventoryCostRecognition.findOne({ _id: target.recognitionId, orgId, status: 'Posted' }).session(session);
          if (!recognition) throw fail('Original invoice recognition changed');
          recognition.costAdjustments.push({ landedCostId: 'CC:' + id, movementId: movement._id, valueMinor: amount, active: true }); await recognition.save({ session }); add('Cost of Goods Sold', amount);
        } else add(target.kind === 'UnbilledShipment' ? 'Inventory Asset' : target.kind === 'SupplierReturn' ? 'Supplier Return Carrying Cost Difference' : 'Inventory Write-off Expense', amount);
      }
    }
    const lines = [{ accountId: String(doc.clearingAccountId), debit: doc.amountMinor < 0 ? -doc.amountMinor / 100 : 0, credit: doc.amountMinor > 0 ? doc.amountMinor / 100 : 0 }];
    for (const [name, amount] of totals) {
      const type = name.includes('Inventory') && name !== 'Inventory Write-off Expense' ? 'Stock Asset' : name === 'Cost of Goods Sold' ? 'Cost of Goods Sold' : 'Expense';
      const accounts = await ChartOfAccount.find({ orgId, status: 'Active', $or: [{ systemAccountType: name }, { accountName: name, accountType: type }] }).session(session);
      if (accounts.length > 1) throw fail('Reconcile ambiguous cost correction account: ' + name);
      const account = accounts[0] || await new ChartOfAccount({ orgId, accountName: name, accountType: type, systemAccountType: name, isSystemAccount: true }).save({ session });
      lines.push({ accountId: String(account._id), debit: amount > 0 ? amount / 100 : 0, credit: amount < 0 ? -amount / 100 : 0 });
    }
    const posting = await LedgerService.postTransaction(orgId, id, 'InventoryCostCorrection', doc.date, lines, { session, currency: doc.currency });
    doc.status = 'Applied'; doc.postingId = posting._id; doc.appliedBy = actorId; doc.appliedAt = new Date(); return doc.save({ session });
  });
}

export async function deleteCostCorrectionDraft(orgId: string, id: string, actorId: string) {
  if (!orgId || !actorId || !mongoose.isValidObjectId(id)) throw fail('Verified actor and correction draft are required', 400);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const draft = await InventoryCostCorrection.findOne({ _id: id, orgId, status: 'Draft', postingId: { $exists: false } }).session(session);
    if (!draft) throw fail('Only an unposted correction draft can be deleted');
    await mongoose.connection.collection('inventorycostcorrectiondraftarchives').insertOne({ ...draft.toObject(), deletedAt: new Date(), deletedBy: actorId }, { session });
    await InventoryCostCorrection.deleteOne({ _id: draft._id, orgId, status: 'Draft' }, { session });
    return { id };
  });
}
