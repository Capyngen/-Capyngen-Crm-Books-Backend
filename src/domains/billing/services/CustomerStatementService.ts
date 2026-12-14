import Customer from '../models/Customer';
import { scopedIdFilter } from '../../../core/utils/tenantFilter';
import { postedGeneralLedger } from '../../books/services/PostedLedgerReports';

export async function getCustomerReceivableStatement(orgId: string, customerId: string, range: { startDate?: unknown; endDate?: unknown } = {}) {
    const customer = await Customer.findOne(scopedIdFilter(customerId, orgId)).lean();
    if (!customer) throw Object.assign(new Error('Customer not found'), { statusCode: 404 });
    const start = range.startDate ? new Date(String(range.startDate)) : new Date(0);
    const end = range.endDate ? new Date(String(range.endDate)) : new Date();
    if (!Number.isFinite(+start) || !Number.isFinite(+end)) throw Object.assign(new Error('Enter valid statement dates'), { statusCode: 400 });
    start.setUTCHours(0, 0, 0, 0); end.setUTCHours(23, 59, 59, 999);
    if (start > end) throw Object.assign(new Error('Statement start date must precede its end date'), { statusCode: 400 });
    const ledger = await postedGeneralLedger(orgId, end);
    const rows = ledger.entries.filter(row => row.contactId === String(customer._id) && /accounts\s*receivable/i.test(row.accountType));
    const cents = (value: number) => Math.round(value * 100);
    let running = rows.filter(row => new Date(row.date) < start).reduce((sum, row) => sum + cents(row.debit) - cents(row.credit), 0);
    const openingBalance = running / 100;
    let debit = 0, credit = 0;
    const transactions = rows.filter(row => new Date(row.date) >= start).map(row => {
      debit += cents(row.debit); credit += cents(row.credit); running += cents(row.debit) - cents(row.credit);
      return { _id: row._id, ledgerEntryId: row.ledgerEntryId, date: row.date, type: row.transactionType,
        reference: row.transactionNumber, details: row.description, debit: row.debit, credit: row.credit,
        balance: running / 100, reversalOfId: row.reversalOfId };
    });
    return {
      customer: { id: customer._id, name: customer.displayName || customer.name || customer.companyName, companyName: customer.companyName,
        email: customer.email, phone: customer.phone, currency: ledger.currency, customerCurrency: customer.currency, billingAddress: customer.billingAddress },
      currency: ledger.currency, basis: 'Posted receivable ledger', period: { startDate: start, endDate: end },
      legacyProfileOpeningBalance: customer.openingBalance, openingBalance, totalDebit: debit / 100, totalCredit: credit / 100,
      closingBalance: running / 100, transactions
    };
}
