const fail = (message: string) => Object.assign(new Error(message), { statusCode: 409 });
export function validateCostAccountingDate(date: Date, activityDates: (Date | string | undefined | null)[] = []) {
  if (!Number.isFinite(+date)) throw fail('Enter a valid accounting date');
  const day = date.toISOString().slice(0, 10);
  if (day > new Date().toISOString().slice(0, 10)) throw fail('Future accounting cannot use current physical cost positions');
  if (activityDates.some(value => value && (!Number.isFinite(+new Date(value)) || new Date(value).toISOString().slice(0, 10) > day))) throw fail('Accounting date precedes the reviewed source or later cost activity; select its current accounting date');
}
