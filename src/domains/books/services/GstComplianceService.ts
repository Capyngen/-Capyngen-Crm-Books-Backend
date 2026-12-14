import { attachReviewedTaxSnapshots } from './DocumentTaxSnapshotService';
import { attachGstStatementReviews } from './GstStatementService';
import { taxCashPeriodSummary } from './TaxCashService';
import Invoice from '../../billing/models/Invoice';
import CreditNote from '../../billing/models/CreditNote';
import Bill from '../../inventory/models/Bill';
import VendorCredit from '../../inventory/models/VendorCredit';
import { buildTenantFilter } from '../../../core/utils/tenantFilter';

const fail = (message: string) => Object.assign(new Error(message), { statusCode: 400 });
const numberOrNull = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
const sumKnown = (rows: any[], key: string) => Math.round(rows.reduce((sum, row) => sum + (typeof row[key] === 'number' ? row[key] : 0), 0) * 100) / 100;
const basis = 'Local source-document working paper. Not a GST portal statement, filed return, eligibility decision or tax-payment instruction.';
const limitations = ['Documents without a current reviewed tax snapshot need GST component/place-of-supply reconciliation before return preparation.',
  'Imported statement mappings and explicit ITC decisions require review; this working paper does not establish external filing or tax payment.'];

export class GstComplianceService {
  private static period(month?: number, year?: number) {
    const now = new Date(), m = month ?? now.getUTCMonth() + 1, y = year ?? now.getUTCFullYear();
    if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y) || y < 1900 || y > 9998) throw fail('Select a valid month and year');
    return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 1)), label: `${String(m).padStart(2, '0')}/${y}` };
  }
  private static scope(orgId: string) {
    if (!orgId) throw Object.assign(new Error('Authenticated workspace is required'), { statusCode: 401 });
    return buildTenantFilter(orgId);
  }
  static async getGSTR1Summary(orgId: string, month?: number, year?: number) {
    const period = this.period(month, year), tenant = this.scope(orgId);
    const [invoices, credits] = await Promise.all([
      Invoice.find({ $and: [tenant, { invoiceDate: { $gte: period.start, $lt: period.end }, status: { $nin: ['Draft', 'Pending Approval', 'Void'] } }] })
        .populate({ path: 'customer', match: tenant, select: 'displayName name companyName gstin taxId' }).sort({ invoiceDate: 1, _id: 1 }).lean(),
      CreditNote.find({ $and: [tenant, { creditNoteDate: { $gte: period.start, $lt: period.end }, status: { $in: ['Open', 'Closed'] } }] })
        .populate({ path: 'customer', match: tenant, select: 'displayName name companyName gstin taxId' }).sort({ creditNoteDate: 1, _id: 1 }).lean()
    ]);
    const rawRecords = [...invoices.map((doc: any) => ({ doc, kind: 'Invoice', sign: 1 })), ...credits.map((doc: any) => ({ doc, kind: 'Credit note', sign: -1 }))].map(({ doc, kind, sign }) => ({
      id: String(doc._id), kind, number: doc.invoiceNumber || doc.creditNoteNumber, date: doc.invoiceDate || doc.creditNoteDate,
      party: doc.customer?.displayName || doc.customer?.name || doc.customer?.companyName || null, gstin: doc.customer?.gstin || null,
      currency: doc.currency || null, subtotal: numberOrNull(doc.subTotal), discount: numberOrNull(doc.discount),
      tax: numberOrNull(doc.taxTotal), total: numberOrNull(doc.total), sign,
      igst: null, cgst: null, sgst: null, cess: null, placeOfSupply: null,
      review: ['GST components and place of supply are not captured in an immutable tax snapshot',
        ...(!doc.customer ? ['Customer identity is unavailable in this workspace'] : []),
        ...(doc.currency !== 'INR' ? ['INR reporting values require reconciliation'] : [])]
    }));
    const records = await attachReviewedTaxSnapshots(orgId, rawRecords);
    const domestic = records.filter(row => row.currency === 'INR');
    return { report: 'Outward supply working paper', taxPeriod: period.label, basis, filingReady: false, limitations,
      summary: { invoiceCount: invoices.length, creditNoteCount: credits.length,
        recordedINRTax: sumKnown(domestic.map(row => ({ tax: row.tax === null ? null : row.tax * row.sign })), 'tax'),
        missingTaxCount: records.filter(row => row.tax === null).length, reviewedINRTax: sumKnown(records.map(row => ({ value: row.reviewedTaxINR === undefined ? null : row.reviewedTaxINR * row.sign })), 'value'), snapshotReviewCount: records.filter(row => row.taxSnapshotStatus !== 'Current reviewed source').length, reviewCount: records.filter(row => row.review?.length).length }, records };
  }
  static async getGSTR2BITCReconciliation(orgId: string, month?: number, year?: number) {
    const period = this.period(month, year), tenant = this.scope(orgId);
    const bills = await Bill.find({ $and: [tenant, { billDate: { $gte: period.start, $lt: period.end }, status: { $in: ['Open', 'Partially Paid', 'Paid'] } }] })
      .populate({ path: 'vendorId', match: tenant, select: 'displayName companyName gstin' }).sort({ billDate: 1, _id: 1 }).lean();
    const credits = await VendorCredit.find({ $and: [tenant, { creditDate: { $gte: period.start, $lt: period.end }, status: { $in: ['Open', 'Closed'] } }] })
      .populate({ path: 'vendorId', match: tenant, select: 'displayName companyName gstin' }).sort({ creditDate: 1, _id: 1 }).lean();
    const rawRecords = [...bills.map((doc: any) => ({ doc, kind: 'Bill', sign: 1 })), ...credits.map((doc: any) => ({ doc, kind: 'VendorCredit', sign: -1 }))].map(({ doc, kind, sign }) => ({ id: String(doc._id), kind, sign, number: doc.vendorInvoiceNumber || doc.vendorCreditNumber || doc.billNumber,
      internalNumber: doc.billNumber || doc.vendorCreditNumber, date: doc.billDate || doc.creditDate, party: doc.vendorId?.displayName || doc.vendorId?.companyName || null,
      gstin: doc.vendorId?.gstin || null, currency: doc.currency || null, subtotal: numberOrNull(doc.subTotal),
      discount: numberOrNull(doc.discount), tax: numberOrNull(doc.taxTotal ?? doc.returnTax), total: numberOrNull(doc.totalAmount),
      portalMatchStatus: 'Not reconciled: portal statement is not imported', eligibleITC: null,
      review: ['ITC eligibility and GST portal matching have not been established', ...(doc.currency !== 'INR' ? ['INR reporting values require reconciliation'] : [])] }));
    const reviewed = await attachReviewedTaxSnapshots(orgId, rawRecords);
    const reconciled = await attachGstStatementReviews(orgId, `${period.start.getUTCFullYear()}-${String(period.start.getUTCMonth() + 1).padStart(2, '0')}`, reviewed);
    const records = reconciled.records;
    return { report: 'Purchase tax working paper', taxPeriod: period.label, basis, filingReady: false, limitations,
      portalStatementImported: reconciled.importedStatementCount > 0, statementReviews: reconciled.statementReviews, summary: { billCount: bills.length, vendorCreditCount: credits.length, importedStatementCount: reconciled.importedStatementCount, unmappedStatementDocumentCount: reconciled.unmappedStatementDocumentCount,
        recordedINRTax: sumKnown(records.filter(row => row.currency === 'INR').map(row => ({ value: row.tax === null ? null : row.tax * row.sign })), 'value'),
        missingTaxCount: records.filter(row => row.tax === null).length, reviewedINRTax: sumKnown(records.map(row => ({ value: row.reviewedTaxINR === undefined ? null : row.reviewedTaxINR * row.sign })), 'value'), snapshotReviewCount: records.filter(row => row.taxSnapshotStatus !== 'Current reviewed source').length,
        verifiedEligibleITC: reconciled.verifiedEligibleITC }, records };
  }
  static async getGSTR3BSummary(orgId: string, month?: number, year?: number) {
    const [outward, inward] = await Promise.all([this.getGSTR1Summary(orgId, month, year), this.getGSTR2BITCReconciliation(orgId, month, year)]);
    const period = this.period(month, year), cash = await taxCashPeriodSummary(orgId, period.start.toISOString().slice(0, 7));
    return { report: 'Tax reconciliation overview', taxPeriod: outward.taxPeriod, basis, filingReady: false, limitations,
      summary: { recordedOutwardINRTax: outward.summary.recordedINRTax, recordedPurchaseINRTax: inward.summary.recordedINRTax,
        eligibleITC: inward.summary.verifiedEligibleITC, netTaxPayable: null, cashLedgerPaid: cash.recordedCashDischargedINR, cashJournalReconciliationRequired: cash.journalReconciliationRequired ? 1 : 0 },
      recordedCashAllocations: cash.allocations,
      records: [...outward.records, ...inward.records] };
  }
  static async getTdsForm26QSummary(orgId: string, quarter?: number, year?: number) {
    const now = new Date(), month = now.getUTCMonth(), y = year ?? now.getUTCFullYear() - (month < 3 ? 1 : 0);
    const q = quarter ?? Math.floor(((month + 9) % 12) / 3) + 1;
    if (!Number.isInteger(q) || q < 1 || q > 4 || !Number.isInteger(y) || y < 1900 || y > 9997) throw fail('Select a valid financial-year start and quarter');
    const start = new Date(Date.UTC(y, 3 + (q - 1) * 3, 1)), end = new Date(Date.UTC(y, 3 + q * 3, 1));
    const tenant = this.scope(orgId);
    const bills = await Bill.find({ $and: [tenant, { billDate: { $gte: start, $lt: end }, status: { $in: ['Open', 'Partially Paid', 'Paid'] }, taxWithheldType: 'TDS' }] })
      .populate({ path: 'vendorId', match: tenant, select: 'displayName companyName pan' }).sort({ billDate: 1, _id: 1 }).lean();
    const records = bills.map((doc: any) => ({ id: String(doc._id), kind: 'Bill withholding', number: doc.billNumber, date: doc.billDate,
      party: doc.vendorId?.displayName || doc.vendorId?.companyName || null, currency: doc.currency || null,
      total: numberOrNull(doc.totalAmount), recordedWithholding: numberOrNull(doc.taxWithheldAmount),
      section: null, rate: null, challan: null, review: ['Recorded bill withholding; payment deduction, section, PAN and challan allocation require reconciliation'] }));
    return { report: 'Recorded supplier withholding working paper', financialYear: `${y}-${y + 1}`, quarter: q,
      basis, filingReady: false, limitations: ['This is not Form 26Q. No statutory rate, section, threshold or payment challan is inferred.'],
      summary: { billCount: records.length, recordedINRWithholding: sumKnown(records.filter(row => row.currency === 'INR'), 'recordedWithholding') }, records };
  }
}
