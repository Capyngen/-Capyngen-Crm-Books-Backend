export function receiptError(message: string, statusCode = 409) {
  return Object.assign(new Error(message), { statusCode });
}
