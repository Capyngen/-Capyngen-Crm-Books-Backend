type Document = { customer?: unknown; currency?: string; balanceDue?: number; remainingCredits?: number };
type Bucket = { currency: string; receivables: number; unusedCredits: number };

// Nominal document currencies stay separate. Profile opening figures are not
// added to open documents; receivable-ledger statements account for posted openings.
export function customerDocumentBalances(invoices: Document[], credits: Document[]) {
  const positions = new Map<string, { currencies: Map<string, { debit: number; credit: number }>; needsReconciliation: boolean }>();
  const accumulate = (document: Document, field: 'balanceDue' | 'remainingCredits') => {
    const id = String(document.customer || '');
    if (!id) return;
    const position = positions.get(id) || { currencies: new Map(), needsReconciliation: false };
    positions.set(id, position);
    const amount = document[field], currency = document.currency;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || !currency || !/^[A-Z]{3}$/.test(currency) || !Number.isSafeInteger(Math.round(amount * 100))) {
      position.needsReconciliation = true; return;
    }
    const bucket = position.currencies.get(currency) || { debit: 0, credit: 0 };
    const key = field === 'balanceDue' ? 'debit' : 'credit';
    const sum = bucket[key] + Math.round(amount * 100);
    if (!Number.isSafeInteger(sum)) { position.needsReconciliation = true; return; }
    bucket[key] = sum;
    position.currencies.set(currency, bucket);
  };
  invoices.forEach(document => accumulate(document, 'balanceDue'));
  credits.forEach(document => accumulate(document, 'remainingCredits'));
  return (id: string, currency: string) => {
    const position = positions.get(id);
    const balancesByCurrency: Bucket[] = [...(position?.currencies || new Map())].map(([currency, value]) => ({ currency, receivables: value.debit / 100, unusedCredits: value.credit / 100 }));
    const current = balancesByCurrency.find(bucket => bucket.currency === currency);
    return { receivables: current?.receivables || 0, outstandingReceivable: current?.receivables || 0, unusedCredits: current?.unusedCredits || 0,
      balancesByCurrency, needsReconciliation: Boolean(position?.needsReconciliation) };
  };
}
