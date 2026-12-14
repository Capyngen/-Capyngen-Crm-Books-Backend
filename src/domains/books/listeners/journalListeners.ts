import { eventBus, EVENTS } from '../../../core/events/eventBus';
import { Journal, IJournalLineItem } from '../models/Journal';

function toFixed2(num: number): number {
  return Math.round(num * 100) / 100;
}

function validateDoubleEntry(lineItems: IJournalLineItem[]) {
  const totalDebits = lineItems.reduce((sum, item) => sum + item.debits, 0);
  const totalCredits = lineItems.reduce((sum, item) => sum + item.credits, 0);
  
  if (toFixed2(totalDebits) !== toFixed2(totalCredits)) {
    throw new Error(`Double-entry validation failed. Debits (${totalDebits}) do not equal Credits (${totalCredits}).`);
  }
  return toFixed2(totalDebits);
}

const generateJournalNumber = (prefix: string = 'JRN') => {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
};

// 1. INVOICE_CREATED
eventBus.on(EVENTS.INVOICE_CREATED, async (payload: { invoice: any, companyId: string }) => {
  try {
    const { invoice, companyId } = payload;
    const totalAmount = validateDoubleEntry([
      { account: 'Accounts Receivable', description: `Invoice ${invoice.invoiceNumber}`, contact: invoice.customer?.toString(), debits: invoice.total, credits: 0 },
      { account: 'Sales Revenue', description: `Invoice ${invoice.invoiceNumber}`, contact: invoice.customer?.toString(), debits: 0, credits: invoice.total }
    ]);
    await (new Journal({ 
      orgId: companyId, 
      date: new Date(), 
      journalNumber: generateJournalNumber('JRN-INV'), 
      notes: `System generated for Invoice ${invoice.invoiceNumber}`, 
      reportingMethod: 'accrual', 
      lineItems: [
        { account: 'Accounts Receivable', debits: invoice.total, credits: 0 }, 
        { account: 'Sales Revenue', debits: 0, credits: invoice.total }
      ], 
      subTotal: totalAmount, 
      total: totalAmount, 
      status: 'Published' 
    })).save();
  } catch (err: any) {
    console.error('[Journal Listener Error] INVOICE_CREATED:', err.message);
  }
});

// 2. BILL_CREATED
eventBus.on(EVENTS.BILL_CREATED, async (payload: { bill: any, companyId: string }) => {
  try {
    const { bill, companyId } = payload;
    const billAmt = Number(bill.total ?? bill.totalAmount ?? 0);
    if (billAmt <= 0) return;
    const totalAmount = validateDoubleEntry([
      { account: 'Inventory Asset / Expense', description: `Bill ${bill.billNumber}`, debits: billAmt, credits: 0 },
      { account: 'Accounts Payable', description: `Bill ${bill.billNumber}`, debits: 0, credits: billAmt }
    ]);
    await (new Journal({ 
      orgId: companyId,
      companyId, 
      date: new Date(), 
      journalNumber: generateJournalNumber('JRN-BILL'), 
      notes: `System generated for Bill ${bill.billNumber}`, 
      reportingMethod: 'accrual', 
      lineItems: [
        { account: 'Inventory Asset / Expense', debits: billAmt, credits: 0 }, 
        { account: 'Accounts Payable', debits: 0, credits: billAmt }
      ], 
      subTotal: totalAmount, 
      total: totalAmount, 
      status: 'Published' 
    })).save();
  } catch (err: any) {
    console.error('[Journal Listener Error] BILL_CREATED:', err.message);
  }
});

// 3. PAYMENT_RECEIVED_CREATED
eventBus.on(EVENTS.PAYMENT_RECEIVED_CREATED, async (payload: { payment: any, companyId: string }) => {
  try {
    const { payment, companyId } = payload;
    // Managed receipts already persist their complete ledger in the source transaction.
    if (payment.settlementVersion) return;
    const totalAmount = validateDoubleEntry([
      { account: 'Cash/Bank', debits: payment.amount, credits: 0 },
      { account: 'Accounts Receivable', debits: 0, credits: payment.amount }
    ]);
    await (new Journal({ 
      orgId: companyId, 
      date: new Date(), 
      journalNumber: generateJournalNumber('JRN-PMT'), 
      notes: `System generated for Payment ${payment.paymentNumber}`, 
      reportingMethod: 'accrual', 
      lineItems: [
        { account: 'Cash/Bank', debits: payment.amount, credits: 0 }, 
        { account: 'Accounts Receivable', debits: 0, credits: payment.amount }
      ], 
      subTotal: totalAmount, 
      total: totalAmount, 
      status: 'Published' 
    })).save();
  } catch (err: any) {
    console.error('[Journal Listener Error] PAYMENT_RECEIVED_CREATED:', err.message);
  }
});

// 4. PAYROLL_FINALIZED
eventBus.on(EVENTS.PAYROLL_FINALIZED, async (payload: { payrollData: any, companyId: string }) => {
  try {
    const { payrollData, companyId } = payload;
    const { totalSalary, totalTds = 0, totalPf = 0, payrollMonth } = payrollData;
    const netPayable = totalSalary - totalTds - totalPf;

    const lineItems: IJournalLineItem[] = [
      { account: 'Salary Expense', debits: totalSalary, credits: 0 }
    ];
    if (totalTds > 0) lineItems.push({ account: 'TDS Payable', debits: 0, credits: totalTds });
    if (totalPf > 0) lineItems.push({ account: 'PF Payable', debits: 0, credits: totalPf });
    lineItems.push({ account: 'Salaries Payable', debits: 0, credits: netPayable });

    const totalAmount = validateDoubleEntry(lineItems);
    await (new Journal({ 
      orgId: companyId, 
      date: new Date(), 
      journalNumber: generateJournalNumber('JRN-PAY'), 
      notes: `Payroll for ${payrollMonth || 'the period'}`, 
      reportingMethod: 'accrual', 
      lineItems, 
      subTotal: totalAmount, 
      total: totalAmount, 
      status: 'Published' 
    })).save();
    console.log(`[Integration] Successfully created balanced Journal entry for Payroll ${payrollMonth}`);
  } catch (err: any) {
    console.error('[Journal Listener Error] PAYROLL_FINALIZED:', err.message);
    throw err;
  }
});
