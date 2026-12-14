export interface CostLayerPosition {
  id: string; date: Date; quantity: number; remainingQty: number; remainingValueMinor: number;
  batchNumber?: string; expiryDate?: Date;
}
const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
const qty = (value: number) => Number(value.toFixed(9));

export function planInventoryCost(layers: CostLayerPosition[], quantity: number, method: 'FIFO' | 'FEFO' | 'WAC', batchNumber?: string, eligibleLayerIds?: Set<string>) {
  if (!Number.isFinite(quantity) || quantity <= 0 || Math.abs(quantity - qty(quantity)) > 1e-10)
    throw fail('Enter a positive quantity with at most nine decimal places');
  if (!['FIFO', 'FEFO', 'WAC'].includes(method)) throw fail('Configure a supported inventory costing method');
  const positions = layers.filter(layer => layer.remainingQty > 0);
  for (const layer of layers) {
    if (!Number.isFinite(layer.remainingQty) || layer.remainingQty < 0 || !Number.isFinite(layer.quantity) || layer.quantity <= 0 || layer.remainingQty > layer.quantity + 1e-9 ||
      !Number.isSafeInteger(layer.remainingValueMinor) || layer.remainingValueMinor < 0 || !Number.isFinite(+new Date(layer.date)))
      throw fail('Reconcile invalid inventory cost layers before dispatch');
  }
  const totalQty = qty(positions.reduce((sum, layer) => sum + layer.remainingQty, 0));
  const totalValue = positions.reduce((sum, layer) => sum + layer.remainingValueMinor, 0);
  if (!Number.isSafeInteger(totalValue)) throw fail('Inventory value exceeds the supported accounting range');
  if (quantity > totalQty + 1e-9) throw fail('Reconcile the missing cost layers before dispatch; purchase rate cannot substitute for carrying cost');
  let needed = quantity;
  const selected = positions.filter(layer => (!batchNumber || layer.batchNumber === batchNumber) && (!eligibleLayerIds || eligibleLayerIds.has(layer.id))).sort((a, b) => {
    const expiry = method === 'FEFO' ? +(a.expiryDate ? new Date(a.expiryDate) : new Date(8640000000000000)) -
      +(b.expiryDate ? new Date(b.expiryDate) : new Date(8640000000000000)) : 0;
    return expiry || +new Date(a.date) - +new Date(b.date) || a.id.localeCompare(b.id);
  });
  const allocations: { layerId: string; quantity: number; valueMinor: number }[] = [];
  for (const layer of selected) {
    if (needed <= 1e-9) break;
    const taken = qty(Math.min(needed, layer.remainingQty));
    const valueMinor = taken === layer.remainingQty ? layer.remainingValueMinor : Math.round(layer.remainingValueMinor * taken / layer.remainingQty);
    allocations.push({ layerId: layer.id, quantity: taken, valueMinor }); needed = qty(needed - taken);
  }
  if (needed > 1e-9) throw fail('The selected batch has insufficient reconciled cost layers');
  // Moving-average costing reprices the remaining pool to its carrying average.
  // Physical layer selection remains FIFO/batch-specific; total value is conserved.
  const issueValueMinor = method === 'WAC' ? (quantity === totalQty ? totalValue : Math.round(totalValue * quantity / totalQty)) :
    allocations.reduce((sum, allocation) => sum + allocation.valueMinor, 0);
  const remainingQty = qty(totalQty - quantity), remainingValueMinor = totalValue - issueValueMinor;
  const byLayer = new Map(allocations.map(allocation => [allocation.layerId, allocation]));
  const remaining = positions.map(layer => ({ ...layer,
    remainingQty: qty(layer.remainingQty - (byLayer.get(layer.id)?.quantity || 0)),
    remainingValueMinor: layer.remainingValueMinor - (byLayer.get(layer.id)?.valueMinor || 0)
  }));
  if (method === 'WAC') {
    let valueLeft = remainingValueMinor, quantityLeft = remainingQty;
    for (const layer of remaining) {
      const value = layer.remainingQty <= 0 ? 0 : layer.remainingQty === quantityLeft ? valueLeft : Math.round(valueLeft * layer.remainingQty / quantityLeft);
      layer.remainingValueMinor = value; valueLeft -= value; quantityLeft = qty(quantityLeft - layer.remainingQty);
    }
    let valueLeftIssue = issueValueMinor, quantityLeftIssue = quantity;
    for (const allocation of allocations) {
      allocation.valueMinor = allocation.quantity === quantityLeftIssue ? valueLeftIssue : Math.round(valueLeftIssue * allocation.quantity / quantityLeftIssue);
      valueLeftIssue -= allocation.valueMinor; quantityLeftIssue = qty(quantityLeftIssue - allocation.quantity);
    }
  }
  return { allocations, positions: remaining, issueValueMinor, remainingQty, remainingValueMinor };
}
