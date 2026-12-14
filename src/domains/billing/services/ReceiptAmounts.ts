/** Receipt amount is gross settlement; withholding and bank fees reduce the bank deposit. */
export function receiptAmounts(payment: { amount: number; taxAmount?: number; bankCharges?: number; exchangeRate?: number; baseTotal?: number; settlementVersion?: number }) {
  const minor = (value: number) => {
    const result = Math.round(value * 100);
    if (!Number.isSafeInteger(result) || value < 0) throw Object.assign(new Error('Reconcile invalid receipt amounts before reporting'), { statusCode: 409 });
    return result;
  };
  const rate = Number(payment.exchangeRate ?? 1);
  if (!Number.isFinite(rate) || rate <= 0) throw Object.assign(new Error('Reconcile the receipt exchange rate before reporting'), { statusCode: 409 });
  const gross = minor(payment.amount), tax = minor(payment.taxAmount || 0), fees = minor(payment.bankCharges || 0);
  if (tax + fees > gross) throw Object.assign(new Error('Receipt deductions exceed the gross settlement'), { statusCode: 409 });
  const baseGross = payment.settlementVersion ? minor(Number(payment.baseTotal)) : minor(gross / 100 * rate);
  const baseTax = minor(tax / 100 * rate), baseFees = minor(fees / 100 * rate);
  return { grossAmount: gross / 100, withholding: tax / 100, bankCharges: fees / 100, netDeposit: (gross - tax - fees) / 100,
    baseGrossAmount: baseGross / 100, baseWithholding: baseTax / 100, baseBankCharges: baseFees / 100, baseNetDeposit: (baseGross - baseTax - baseFees) / 100 };
}
