import SupplierReturn from '../../inventory/models/SupplierReturn';
import { payableAccount } from './MatchedVendorCreditService';
import { creditBaseMinor } from './VendorCreditCurrency';
import { lockAccountingState } from './accountingState';
import { CurrencyService } from './currencyService';
import mongoose, { type ClientSession } from 'mongoose';
import { buildTenantFilter, scopedIdFilter } from '../../../core/utils/tenantFilter';
import Bill, { type IBillItem } from '../../inventory/models/Bill';
import VendorCredit, { type IVendorCredit } from '../../inventory/models/VendorCredit';
import type { ISupplierReturn } from '../../inventory/models/SupplierReturn';
import { receiptError } from '../../inventory/services/receiptError';
import { lockMatchedBillForSettlement } from './MatchedBillSettlement';
import { postPurchaseMatch, purchaseAmountMinor } from './PurchaseMatchLedger';

const returnableBill = { matchedReceiptBill: true, approvalStatus: 'Approved', status: { $in: ['Open', 'Partially Paid', 'Paid'] } };

export async function getBilledReturnOptions(orgId: string, poId: string, receiptId: string) {
  return Bill.find({
    ...buildTenantFilter(orgId), ...returnableBill, purchaseOrderId: poId, 'lineItems.purchaseReceiptId': receiptId
  }).select('billNumber').lean();
}

export async function getBilledReturnUsage(orgId: string, billId: string, poId: string, receiptId: string, session?: ClientSession, lock = false) {
  if (lock && session) await lockMatchedBillForSettlement(orgId, billId, session);
  const bill = await Bill.findOne({
    ...scopedIdFilter(billId, orgId), ...returnableBill, purchaseOrderId: poId, 'lineItems.purchaseReceiptId': receiptId
  }).session(session ?? null);
  if (!bill || !bill.currency || !Number.isFinite(bill.exchangeRate) || bill.exchangeRate! <= 0) throw receiptError('Select an approved matched bill with its actual currency/rate snapshot');
  const remaining = new Map<string, { quantity: number; netMinor: number; netBaseMinor: number }>();
  if (bill.baseCurrency && bill.baseCurrency !== await CurrencyService.getBaseCurrency(orgId)) throw receiptError('Reconcile the original bill base currency');
  const rate = bill.exchangeRate!, nativeTotal = bill.lineItems.reduce((sum: number, line: IBillItem) => sum + (line.matchedSourceMinor ?? purchaseAmountMinor(line.amount)), 0);
  const baseTax = creditBaseMinor(purchaseAmountMinor(bill.taxTotal || 0), rate), withheld = creditBaseMinor(purchaseAmountMinor(bill.taxWithheldAmount || 0), rate);
  let baseRemaining = purchaseAmountMinor(bill.baseTotal ?? bill.totalAmount) - baseTax + (bill.taxWithheldType === 'TCS' ? -withheld : withheld), nativeRemaining = nativeTotal;
  for (const line of bill.lineItems) {
    const native = line.matchedSourceMinor ?? purchaseAmountMinor(line.amount);
    const base = native === nativeRemaining ? baseRemaining : Math.round(baseRemaining * native / nativeRemaining);
    baseRemaining -= base; nativeRemaining -= native;
    if (String(line.purchaseReceiptId) === receiptId && line.receiptLineId) {
      remaining.set(line.receiptLineId, { quantity: line.quantity, netMinor: native, netBaseMinor: base });
    }
  }
  const credits = await VendorCredit.find({
    ...buildTenantFilter(orgId), billId: bill._id, supplierReturnId: { $type: 'string' }, status: { $ne: 'Void' }
  }).select('returnedBillLines').session(session ?? null).lean<IVendorCredit[]>();
  for (const credit of credits) {
    for (const line of credit.returnedBillLines || []) {
      const source = remaining.get(line.receiptLineId);
      if (!source) continue;
      source.quantity -= line.quantity;
      source.netMinor -= line.netMinor;
      source.netBaseMinor -= line.netBaseMinor ?? (bill.currency === await CurrencyService.getBaseCurrency(orgId) ? line.netMinor : NaN);
    }
  }
  const noChargeReturns = await SupplierReturn.find({ orgId, billId, purchaseReceiveId: receiptId, status: { $in: ['Dispatched', 'Acknowledged'] }, vendorCreditId: { $exists: false } }).select('items').session(session ?? null);
  for (const record of noChargeReturns) for (const line of record.items) {
    const source = remaining.get(line.receiptLineId);
    if (!source) continue;
    if (source.netMinor !== 0) throw receiptError('Reconcile the missing financial credit for this previous billed supplier return');
    source.quantity -= line.quantity;
  }
  return { bill, remaining };
}

export async function recordBilledReturn(orgId: string, receipt: { _id: unknown; poNumber?: string }, record: ISupplierReturn,
  date: Date, session: ClientSession) {
  const { bill, remaining } = await getBilledReturnUsage(orgId, record.billId!, record.purchaseOrderId, String(receipt._id), session, true);
  const byLine = new Map<string, { quantity: number; netMinor: number; netBaseMinor: number }>();
  const lines = record.items.map(line => {
    const outstanding = remaining.get(line.receiptLineId);
    if (!outstanding || !Number.isSafeInteger(outstanding.netBaseMinor) || outstanding.netBaseMinor < 0 || outstanding.netMinor < 0 || line.quantity - outstanding.quantity > 1e-10) {
      throw receiptError('Return exceeds this bill line’s remaining returnable quantity');
    }
    const source = bill.lineItems.find((entry: IBillItem) => entry.receiptLineId === line.receiptLineId)!;
    const amount = Math.abs(outstanding.quantity - line.quantity) <= 1e-10
      ? outstanding.netMinor : Math.min(outstanding.netMinor, Math.round(outstanding.netMinor * line.quantity / outstanding.quantity));
    const baseAmount = Math.abs(outstanding.quantity - line.quantity) <= 1e-10 ? outstanding.netBaseMinor : Math.round(outstanding.netBaseMinor * line.quantity / outstanding.quantity);
    outstanding.netBaseMinor -= baseAmount;
    outstanding.netMinor -= amount;
    outstanding.quantity -= line.quantity;
    const current = byLine.get(line.receiptLineId) || { quantity: 0, netMinor: 0, netBaseMinor: 0 };
    current.quantity += line.quantity;
    current.netMinor += amount; current.netBaseMinor += baseAmount;
    byLine.set(line.receiptLineId, current);
    return { itemId: line.itemId, quantity: line.quantity, rate: source.rate, account: 'Supplier Returns Clearing', amount: amount / 100 };
  });
  const total = [...byLine.values()].reduce((sum, line) => sum + line.netMinor, 0);
  if (!total) return null; // Free billed goods need a physical return, not a fabricated financial credit.
  const baseTotal = [...byLine.values()].reduce((sum, line) => sum + line.netBaseMinor, 0);
  await postPurchaseMatch(orgId, {
    id: String(record._id), number: record.returnNumber, date, type: 'BilledSupplierReturn',
    lines: [{ account: 'supplierReturns', debit: baseTotal }, { account: 'inventory', credit: baseTotal }]
  }, session);
  return new VendorCredit({
    orgId, companyId: orgId, source: 'books', currency: bill.currency, exchangeRate: bill.exchangeRate, baseCurrency: await CurrencyService.getBaseCurrency(orgId), returnClearingBaseMinor: baseTotal,
    vendorId: record.vendorId, billId: bill._id, vendorCreditNumber: 'Pending ' + record.returnNumber,
    referenceNumber: record.returnNumber, creditDate: date, supplierReturnId: String(record._id),
    managedSettlement: true, approvalStatus: 'Draft', status: 'Draft',
    returnedBillLines: [...byLine].map(([receiptLineId, value]) => ({ receiptLineId, ...value })),
    lineItems: lines, subTotal: total / 100, totalAmount: total / 100
  }).save({ session });
}

export async function confirmBilledReturnCredit(orgId: string, id: string, input: {
  supplierCreditNumber?: string; tax?: number; total?: number; withholdingAmount?: number; sourceTaxInput?: any;
}) {
  const number = typeof input.supplierCreditNumber === 'string' ? input.supplierCreditNumber.trim() : '';
  if (!number || number.length > 100 || !Number.isFinite(input.tax) || input.tax! < 0 ||
      !Number.isFinite(input.total) || input.total! <= 0) {
    throw receiptError('Enter the supplier credit number, tax and total', 400);
  }
  if (input.withholdingAmount !== undefined && (typeof input.withholdingAmount !== 'number' || !Number.isFinite(input.withholdingAmount) || input.withholdingAmount < 0)) throw receiptError('Enter a nonnegative actual returned withholding amount', 400);
  const withheld = purchaseAmountMinor(input.withholdingAmount ?? 0);
  const tax = purchaseAmountMinor(input.tax!);
  const total = purchaseAmountMinor(input.total!);
  return mongoose.connection.transaction(async session => {
    await lockAccountingState(orgId, session);
    const credit: IVendorCredit | null = await VendorCredit.findOne(scopedIdFilter(id, orgId)).session(session);
    if (!credit?.supplierReturnId || !credit.billId) throw receiptError('Linked return credit not found', 404);
    if (credit.status !== 'Draft') {
      if (input.sourceTaxInput && JSON.stringify(credit.get('sourceTaxInput')) !== JSON.stringify(input.sourceTaxInput)) throw receiptError('This supplier credit was already posted with different tax selections');
      if (credit.vendorCreditKey === number.toLowerCase() && purchaseAmountMinor(credit.totalAmount) === total &&
          purchaseAmountMinor(credit.returnTax || 0) === tax && purchaseAmountMinor(credit.returnWithheld || 0) === withheld) return credit;
      throw receiptError('This supplier credit has already been posted');
    }
    const bill = await lockMatchedBillForSettlement(orgId, String(credit.billId), session);
    if (!bill || bill.approvalStatus !== 'Approved' || !['Open', 'Partially Paid', 'Paid'].includes(bill.status)) {
      throw receiptError('Reconcile the original bill before posting supplier credit');
    }
    const net = purchaseAmountMinor(credit.subTotal);
    const otherCredits = await VendorCredit.find({
      ...buildTenantFilter(orgId), _id: { $ne: credit._id }, billId: bill._id,
      status: { $in: ['Open', 'Closed'] }
    }).select('returnTax totalAmount subTotal returnWithheld').session(session).lean<IVendorCredit[]>();
    const priorTax = otherCredits.reduce((sum, entry) => sum + purchaseAmountMinor(entry.returnTax || 0), 0);
    const priorTotal = otherCredits.reduce((sum, entry) => sum + purchaseAmountMinor(entry.totalAmount), 0);
    const priorWithheld = otherCredits.reduce((sum, entry) => sum + purchaseAmountMinor(entry.returnWithheld || 0), 0);
    const withholdingSign = bill.taxWithheldType === 'TCS' ? 1 : -1;
    if (net + tax + withholdingSign * withheld !== total || withheld + priorWithheld > purchaseAmountMinor(bill.taxWithheldAmount || 0) || tax + priorTax > purchaseAmountMinor(bill.taxTotal || 0) ||
        total + priorTotal > purchaseAmountMinor(bill.totalAmount)) {
      throw receiptError('The credit must match returned net value plus supplier tax and stay within the original bill totals');
    }
    const duplicate = await VendorCredit.exists({
      ...buildTenantFilter(orgId), _id: { $ne: credit._id }, vendorId: credit.vendorId, vendorCreditKey: number.toLowerCase()
    }).session(session);
    if (duplicate) throw receiptError('This supplier credit number is already recorded');
    const date = new Date();
    const currency = credit.currency!, baseCurrency = await CurrencyService.getBaseCurrency(orgId);
    const rate = await CurrencyService.getExchangeRate(orgId, currency, date);
    const baseTotal = creditBaseMinor(total, rate), baseTax = creditBaseMinor(tax, rate), baseWithheld = creditBaseMinor(withheld, rate);
    const baseNet = baseTotal - baseTax - withholdingSign * baseWithheld;
    const clearing = credit.returnClearingBaseMinor ?? creditBaseMinor(net, Number(bill.exchangeRate));
    const difference = baseNet - clearing;
    credit.exchangeRate = rate; credit.baseCurrency = baseCurrency; credit.baseTotal = baseTotal / 100; credit.returnWithheld = withheld / 100;
    credit.set('taxWithheldType', bill.taxWithheldType || 'none'); credit.set('taxWithheldAmount', withheld / 100);
    credit.set('taxTotal', tax / 100); if (Object.hasOwn(input, 'sourceTaxInput')) credit.set('sourceTaxInput', input.sourceTaxInput);
    credit.returnTax = tax / 100; credit.creditDate = date; credit.totalAmount = total / 100; credit.vendorCreditNumber = number;
    await postPurchaseMatch(orgId, {
      id, number, date, type: 'VendorCredit', taxSource: credit,
      lines: [{ account: 'payable', accountId: await payableAccount(orgId, bill, session), debit: baseTotal, contactId: String(credit.vendorId) },
        { account: 'supplierReturns', credit: clearing }, { account: 'inputTax', credit: baseTax },
        ...(baseWithheld ? [bill.taxWithheldType === 'TCS' ? { account: 'collectedTax' as const, credit: baseWithheld } : { account: 'withholding' as const, debit: baseWithheld }] : []),
        ...(difference ? [{ account: 'purchaseFx' as const, debit: Math.max(0, -difference), credit: Math.max(0, difference) }] : [])]
    }, session);
    credit.exchangeRate = rate; credit.baseCurrency = baseCurrency; credit.baseTotal = baseTotal / 100; credit.returnWithheld = withheld / 100;
    credit.postingTotalMinor = baseTotal + (bill.taxWithheldType === 'TCS' ? 0 : baseWithheld) + Math.max(0, -difference);
    credit.returnTax = tax / 100;
    credit.creditDate = date;
    credit.totalAmount = total / 100;
    credit.remainingCredits = total / 100;
    credit.status = 'Open';
    credit.approvalStatus = 'Approved';
    credit.vendorCreditNumber = number;
    credit.vendorCreditKey = number.toLowerCase();
    return credit.save({ session });
  });
}
