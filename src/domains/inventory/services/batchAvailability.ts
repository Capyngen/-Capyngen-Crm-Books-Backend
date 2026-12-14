export function isBatchAvailable(batch: { status?: string; expiryDate?: string }, now = new Date()) {
  if (batch.status !== 'Active') return false;
  if (!batch.expiryDate) return true;
  const expiration = new Date(batch.expiryDate);
  if (!Number.isFinite(+expiration)) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(batch.expiryDate)) expiration.setUTCHours(23, 59, 59, 999);
  return expiration >= now;
}

type PickableBatch = { batchNo: string; status?: string; expiryDate?: string; mfgDate?: string;
  quantity: number; committedQuantity?: number; warehouse?: string; bin?: string };

export function compareBatchesFEFO(a: Pick<PickableBatch, 'expiryDate' | 'mfgDate' | 'batchNo'>,
  b: Pick<PickableBatch, 'expiryDate' | 'mfgDate' | 'batchNo'>) {
  const expiry = (value?: string) => value ? +new Date(value) : Infinity;
  const first = expiry(a.expiryDate), second = expiry(b.expiryDate);
  if (first !== second) return first < second ? -1 : 1;
  const madeA = a.mfgDate ? +new Date(a.mfgDate) : Infinity;
  const madeB = b.mfgDate ? +new Date(b.mfgDate) : Infinity;
  if (Number.isFinite(madeA) && Number.isFinite(madeB) && madeA !== madeB) return madeA - madeB;
  return a.batchNo.localeCompare(b.batchNo);
}

/** Plan first, then let the caller reserve all quantities in its stock transaction. */
export function planBatchesFEFO<T extends PickableBatch>(batches: T[], warehouse: string, bin: string,
  quantity: number, batchNo?: string, now = new Date()) {
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error('Enter a positive batch quantity');
  const eligible = batches.filter(batch => batch.warehouse === warehouse && batch.bin === bin &&
    isBatchAvailable(batch, now) && (!batchNo || batch.batchNo === batchNo) &&
    Number.isFinite(batch.quantity) && Number.isFinite(batch.committedQuantity || 0) &&
    batch.quantity > (batch.committedQuantity || 0)).sort(compareBatchesFEFO);
  if (batchNo && eligible.length !== 1) throw new Error('Select a unique active batch in the source bin');
  let remaining = quantity;
  const plan: { batch: T; quantity: number }[] = [];
  for (const batch of eligible) {
    const picked = Math.min(remaining, batch.quantity - (batch.committedQuantity || 0));
    if (picked > 0) plan.push({ batch, quantity: picked });
    remaining = Number((remaining - picked).toFixed(9));
    if (remaining <= 1e-9) break;
  }
  if (remaining > 1e-9) throw new Error('Insufficient unexpired, uncommitted batch stock in the selected bin');
  return plan;
}
