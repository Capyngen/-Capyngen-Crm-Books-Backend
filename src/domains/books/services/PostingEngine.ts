import mongoose from 'mongoose';
import PaymentReceived from '../../billing/models/PaymentReceived';
import LedgerEntry from '../models/LedgerEntry';
import { createHash } from 'node:crypto';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { ChartOfAccount } from '../models/ChartOfAccount';
import { LedgerService } from './ledgerService';
import { applySourceTax } from './SourceTaxPlugin';
import { CurrencyService } from './currencyService';

export class PostingEngine {
  
  /**
   * Helper to safely find an existing account matching accountType/systemAccountType,
   * or create a standardized system account if none exists for the organization.
   */
  private static async getAccount(orgId: string, accountType: string, defaultName: string, session?: mongoose.ClientSession): Promise<string> {
    const account = await ChartOfAccount.findOne({
      $or: [{ orgId }, { companyId: orgId }], accountName: defaultName
    }).session(session ?? null);
    if (account) {
      if (account.status !== 'Active' || account.accountType !== accountType) {
        throw new Error('Configure an active ' + defaultName + ' account of type ' + accountType);
      }
      return String(account._id);
    }
    const id = new mongoose.Types.ObjectId(createHash('sha256').update(orgId + ':posting-account:' + defaultName).digest('hex').slice(0, 24));
    const created = await ChartOfAccount.findOneAndUpdate({ _id: id, orgId }, {
      $setOnInsert: { orgId, accountType, accountName: defaultName, status: 'Active', isSystemAccount: true }
    }, { upsert: true, returnDocument: 'after', runValidators: true, session });
    if (!created || created.status !== 'Active' || created.accountType !== accountType) throw new Error('System account configuration requires reconciliation');
    return String(created._id);
  }

  static async handleEvent(eventType: string, payload: any, session?: mongoose.ClientSession) {
    const orgId = resolveStrictOrgId(payload?.companyId || payload?.orgId);
    if (!orgId) throw new Error('An authenticated organization is required for financial posting');
    payload = { ...payload, companyId: orgId, orgId };
    if (await this.postSelectedTaxSource(eventType, payload, session)) return;
    try {
      switch (eventType) {
        case 'INVOICE_APPROVED':
          await this.postInvoice(payload);
          break;
        case 'PAYMENT_RECEIVED':
          await this.postPaymentReceived(payload);
          break;
        case 'CREDIT_NOTE_APPROVED':
          await this.postCreditNote(payload, session);
          break;
        case 'CUSTOMER_OPENING_BALANCE':
          await this.postCustomerOpeningBalance(payload);
          break;
        case 'BILL_APPROVED':
          await this.postBill(payload);
          break;
        case 'PAYMENT_MADE':
          await this.postPaymentMade(payload);
          break;
        case 'VENDOR_CREDIT_APPROVED':
          await this.postVendorCredit(payload);
          break;
        case 'DELIVERY_CHALLAN_ISSUED':
          await this.postDeliveryChallan(payload);
          break;
        case 'INVENTORY_ADJUSTMENT':
          await this.postInventoryAdjustment(payload);
          break;
        case 'STOCK_TRANSFER_DISPATCHED':
          await this.postStockTransferDispatched(payload);
          break;
        case 'STOCK_TRANSFER_RECEIVED':
          await this.postStockTransferReceived(payload);
          break;
        case 'LANDED_COST_APPLIED':
          await this.postLandedCost(payload);
          break;
        case 'EXPENSE_APPROVED':
          await this.postExpense(payload);
          break;
        case 'PAYROLL_FINALIZED':
          await this.postPayroll(payload);
          break;
        case 'PAYROLL_DISBURSED':
          await this.postPayrollDisbursed(payload);
          break;
        case 'EMPLOYEE_EXPENSE_APPROVED':
          await this.postEmployeeExpenseApproved(payload);
          break;
        case 'EMPLOYEE_EXPENSE_REIMBURSED':
          await this.postEmployeeExpenseReimbursed(payload);
          break;
        default:
          throw new Error('Unsupported financial event: ' + eventType);
      }
    } catch (error) {
      throw error;
    }
  }

  private static async postSelectedTaxSource(event: string, payload: any, existingSession?: mongoose.ClientSession) {
    const kind = ({ INVOICE_APPROVED: 'Invoice', BILL_APPROVED: 'Bill', CREDIT_NOTE_APPROVED: 'CreditNote', VENDOR_CREDIT_APPROVED: 'VendorCredit' } as Record<string, string>)[event];
    if (!kind) return false;
    const id = payload.invoiceId || payload.billId || payload.creditNoteId || payload.creditId || payload._id;
    if (!mongoose.isValidObjectId(id)) return false;
    const model: mongoose.Model<any> = kind === 'Invoice' ? (await import('../../billing/models/Invoice')).default
      : kind === 'Bill' ? (await import('../../inventory/models/Bill')).default
        : kind === 'CreditNote' ? (await import('../../billing/models/CreditNote')).default : (await import('../../inventory/models/VendorCredit')).default;
    const orgId = payload.orgId;
    const source: any = await model.findOne({ orgId, _id: id }).session(existingSession || null);
    if (!source?.sourceTaxInput) return false;
    const work = async (session: mongoose.ClientSession) => {
      const { lockAccountingState } = await import('./accountingState'); await lockAccountingState(orgId, session);
      const doc: any = await model.findOne({ orgId, _id: id }).session(session);
      if (!doc || !doc.sourceTaxInput) throw Object.assign(new Error('Source tax selection changed before posting'), { statusCode: 409 });
      await applySourceTax(doc, kind, session);
      const base = await CurrencyService.getBaseCurrency(orgId), rate = doc.currency === base ? 1 : doc.exchangeRate;
      if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) throw Object.assign(new Error('Retain the actual native-to-base exchange rate before posting this source'), { statusCode: 409 });
      const amount = (value: number) => Math.round(value * rate * 100);
      const total = amount(doc.total ?? doc.totalAmount), tax = amount(doc.taxTotal), withheld = amount(doc.taxWithheldAmount || 0);
      const sign = doc.taxWithheldType === 'TDS' ? 1 : doc.taxWithheldType === 'TCS' ? -1 : 0;
      const net = total - tax + sign * withheld;
      if (![total, tax, withheld, net].every(Number.isSafeInteger) || total <= 0 || net < 0) throw Object.assign(new Error('Reconcile source base currency totals before tax posting'), { statusCode: 409 });
      const sales = kind === 'Invoice' || kind === 'CreditNote', credit = kind === 'CreditNote' || kind === 'VendorCredit';
      const control = await this.getAccount(orgId, sales ? 'Accounts Receivable' : 'Accounts Payable', sales ? 'Accounts Receivable' : 'Accounts Payable', session);
      const operating = await this.getAccount(orgId, sales ? (credit ? 'Expense' : 'Income') : (credit ? 'Income' : 'Expense'), sales ? (credit ? 'Sales Returns & Discounts' : 'Sales Revenue') : (credit ? 'Purchase Returns & Rebates' : 'Cost of Goods Sold & Expenses'), session);
      const debitControl = sales !== credit;
      const lines: any[] = [
        { accountId: control, debit: debitControl ? total / 100 : 0, credit: debitControl ? 0 : total / 100, contactId: String(doc.customer || doc.vendorId) },
        { accountId: operating, debit: debitControl ? 0 : net / 100, credit: debitControl ? net / 100 : 0 }
      ];
      if (tax) lines.push({ accountId: await this.getAccount(orgId, sales ? 'Other Current Liability' : 'Other Current Asset', sales ? 'Output GST / Tax Payable' : 'Input GST / Recoverable Tax', session), debit: debitControl ? 0 : tax / 100, credit: debitControl ? tax / 100 : 0 });
      if (withheld) {
        const debit = sign === 1 ? debitControl : !debitControl;
        const asset = sales ? doc.taxWithheldType === 'TDS' : doc.taxWithheldType === 'TCS';
        lines.push({ accountId: await this.getAccount(orgId, asset ? 'Other Current Asset' : 'Other Current Liability', sales ? (asset ? 'Customer Withholding Receivable' : 'Customer Tax Collected Payable') : (asset ? 'Supplier Tax Collected at Source' : 'Supplier Withholding Payable'), session), debit: debit ? withheld / 100 : 0, credit: debit ? 0 : withheld / 100 });
      }
      const date = new Date(doc.invoiceDate || doc.billDate || doc.creditNoteDate || doc.creditDate);
      await LedgerService.postTransaction(orgId, String(doc._id), kind, date, lines.filter(line => line.debit || line.credit), { session, currency: base, taxSource: doc });
    };
    if (existingSession) await work(existingSession); else await mongoose.connection.transaction(work);
    return true;
  }

  // ─── 1. SALES & BILLING ───────────────────────────────────────────────────

  private static async postInvoice(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const invoiceId = payload.invoiceId || payload._id?.toString();
    const grandTotal = Number(payload.grandTotal || payload.total || 0);
    const subTotal = Number(payload.subTotal || grandTotal);
    const taxTotal = Number(payload.taxTotal || (grandTotal - subTotal) || 0);
    const date = payload.invoiceDate ? new Date(payload.invoiceDate) : new Date();

    if (grandTotal <= 0) return;

    const arAcc = await this.getAccount(orgId, 'Accounts Receivable', 'Accounts Receivable');
    const salesAcc = await this.getAccount(orgId, 'Income', 'Sales Revenue');

    const lines: any[] = [
      { accountId: arAcc, debit: grandTotal, credit: 0, contactId: payload.customerId, description: `Invoice #${payload.invoiceNumber || invoiceId}` },
      { accountId: salesAcc, debit: 0, credit: subTotal, description: `Sales Revenue` }
    ];

    if (taxTotal > 0) {
      const taxAcc = await this.getAccount(orgId, 'Other Current Liability', 'Output GST / Tax Payable');
      lines.push({ accountId: taxAcc, debit: 0, credit: taxTotal, description: `Tax Output` });
    }

    // Ensure debits strictly equal credits
    const totalDebit = lines.reduce((s, l) => s + (l.debit || 0), 0);
    const totalCredit = lines.reduce((s, l) => s + (l.credit || 0), 0);
    const diff = Math.round((totalDebit - totalCredit) * 100) / 100;
    if (diff !== 0) {
      lines[1].credit += diff; // absorb rounding cent into sales
    }

    await LedgerService.postTransaction(orgId, invoiceId, 'Invoice', date, lines);
    console.log(`[PostingEngine] Successfully posted balanced GL entry for Invoice ${payload.invoiceNumber || invoiceId}`);
  }

  private static async postPaymentReceived(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const paymentId = payload.paymentId || payload._id?.toString();
    const managed = paymentId ? await PaymentReceived.findOne({ _id: paymentId, orgId, settlementVersion: 1 }) : null;
    if (managed) {
      if (!await LedgerEntry.exists({ orgId, transactionId: paymentId, transactionType: 'PaymentReceived' })) throw new Error('Reconcile the managed receipt ledger before replay');
      return;
    }
    if (payload.taxDeducted || payload.taxAmount || payload.bankCharges || Number(payload.exchangeRate || 1) !== 1) throw new Error('Use the transactional receipt settlement service for withholding, bank charges and foreign currency');
    const amount = Number(payload.amount || 0);
    const date = payload.paymentDate ? new Date(payload.paymentDate) : new Date();

    if (amount <= 0) return;

    const bankAcc = payload.depositToAccountId || await this.getAccount(orgId, 'Bank', 'Bank Account');
    const arAcc = await this.getAccount(orgId, 'Accounts Receivable', 'Accounts Receivable');

    const lines = [
      { accountId: bankAcc, debit: amount, credit: 0, description: `Customer Payment #${payload.paymentNumber || paymentId}` },
      { accountId: arAcc, debit: 0, credit: amount, contactId: payload.customerId, description: `Accounts Receivable Settlement` }
    ];

    await LedgerService.postTransaction(orgId, paymentId, 'PaymentReceived', date, lines);
    console.log(`[PostingEngine] Successfully posted GL entry for PaymentReceived ${paymentId}`);
  }

  private static async postCreditNote(payload: any, session?: mongoose.ClientSession) {
    const orgId = payload.companyId || payload.orgId;
    const creditNoteId = payload.creditNoteId || payload._id?.toString();
    const total = Number(payload.total || payload.amount || 0);
    const taxTotal = Number(payload.taxTotal ?? 0);
    const subTotal = total - taxTotal;
    if (!Number.isFinite(total) || !Number.isFinite(taxTotal) || taxTotal < 0 || subTotal < 0) throw new Error('Reconcile the credit total and explicit tax amount before posting');
    const date = payload.date ? new Date(payload.date) : new Date();

    if (total <= 0) return;

    const salesReturnAcc = await this.getAccount(orgId, 'Expense', 'Sales Returns & Discounts', session);
    const arAcc = await this.getAccount(orgId, 'Accounts Receivable', 'Accounts Receivable', session);

    const lines: any[] = [
      { accountId: salesReturnAcc, debit: subTotal, credit: 0, description: `Credit Note #${payload.creditNoteNumber || creditNoteId}` },
      { accountId: arAcc, debit: 0, credit: total, contactId: payload.customerId, description: `AR Credit Application` }
    ];

    if (taxTotal > 0) {
      const taxAcc = await this.getAccount(orgId, 'Other Current Liability', 'Output GST / Tax Payable', session);
      lines.push({ accountId: taxAcc, debit: taxTotal, credit: 0, description: `Tax Reversal` });
    }

    const totalDebit = lines.reduce((s, l) => s + (l.debit || 0), 0);
    const totalCredit = lines.reduce((s, l) => s + (l.credit || 0), 0);
    const diff = Math.round((totalDebit - totalCredit) * 100) / 100;
    if (diff !== 0) {
      lines[0].debit -= diff;
    }

    await LedgerService.postTransaction(orgId, creditNoteId, 'CreditNote', date, lines, { session, currency: payload.currency });
    console.log(`[PostingEngine] Successfully posted GL entry for CreditNote ${creditNoteId}`);
  }

  private static async postCustomerOpeningBalance(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const customerId = payload.customerId;
    const balance = Number(payload.openingBalance || 0);

    if (balance <= 0) return;

    const arAcc = await this.getAccount(orgId, 'Accounts Receivable', 'Accounts Receivable');
    const equityAcc = await this.getAccount(orgId, 'Equity', 'Opening Balance Equity');

    const lines = [
      { accountId: arAcc, debit: balance, credit: 0, contactId: customerId, description: `Opening Receivables Balance` },
      { accountId: equityAcc, debit: 0, credit: balance, description: `Opening Equity Balance` }
    ];

    await LedgerService.postTransaction(orgId, `CUST_OP_${customerId}`, 'Invoice', new Date(), lines);
  }

  // ─── 2. PURCHASES & ACCOUNTS PAYABLE ──────────────────────────────────────

  private static async postBill(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const billId = payload.billId || payload._id?.toString();
    const grandTotal = Number(payload.grandTotal || payload.totalAmount || payload.total || 0);
    const subTotal = Number(payload.subTotal || grandTotal);
    const taxTotal = Number(payload.taxTotal || (grandTotal - subTotal) || 0);
    const date = payload.billDate ? new Date(payload.billDate) : new Date();

    if (grandTotal <= 0) return;

    const expenseAcc = await this.getAccount(orgId, 'Expense', 'Cost of Goods Sold & Expenses');
    const apAcc = await this.getAccount(orgId, 'Accounts Payable', 'Accounts Payable');

    const lines: any[] = [
      { accountId: expenseAcc, debit: subTotal, credit: 0, description: `Vendor Bill #${payload.billNumber || billId}` },
      { accountId: apAcc, debit: 0, credit: grandTotal, contactId: payload.vendorId, description: `Accounts Payable` }
    ];

    if (taxTotal > 0) {
      const inputTaxAcc = await this.getAccount(orgId, 'Other Current Asset', 'Input Tax Credit (GST)');
      lines.push({ accountId: inputTaxAcc, debit: taxTotal, credit: 0, description: `Input Tax Credit` });
    }

    const totalDebit = lines.reduce((s, l) => s + (l.debit || 0), 0);
    const totalCredit = lines.reduce((s, l) => s + (l.credit || 0), 0);
    const diff = Math.round((totalDebit - totalCredit) * 100) / 100;
    if (diff !== 0) {
      lines[0].debit += diff;
    }

    await LedgerService.postTransaction(orgId, billId, 'Bill', date, lines);
    console.log(`[PostingEngine] Successfully posted balanced GL entry for Bill ${payload.billNumber || billId}`);
  }

  private static async postPaymentMade(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const paymentId = payload.paymentId || payload._id?.toString();
    const amount = Number(payload.amount || 0);
    const tdsAmount = Number(payload.tdsAmount || 0);
    const totalCleared = amount + tdsAmount;
    const date = payload.paymentDate ? new Date(payload.paymentDate) : new Date();

    if (totalCleared <= 0) return;

    const apAcc = await this.getAccount(orgId, 'Accounts Payable', 'Accounts Payable');
    const bankAcc = payload.paidThroughAccountId || await this.getAccount(orgId, 'Bank', 'Bank Account');

    const lines: any[] = [
      { accountId: apAcc, debit: totalCleared, credit: 0, contactId: payload.vendorId, description: `Vendor Settlement #${payload.paymentNumber || paymentId}` },
      { accountId: bankAcc, debit: 0, credit: amount, description: `Bank Disbursement` }
    ];

    if (tdsAmount > 0) {
      const tdsAcc = await this.getAccount(orgId, 'Other Current Liability', 'TDS / Withholding Tax Payable');
      lines.push({ accountId: tdsAcc, debit: 0, credit: tdsAmount, description: `TDS Deducted` });
    }

    await LedgerService.postTransaction(orgId, paymentId, 'PaymentMade', date, lines);
    console.log(`[PostingEngine] Successfully posted GL entry for PaymentMade ${paymentId}`);
  }

  private static async postVendorCredit(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const creditId = payload.creditId || payload._id?.toString();
    const total = Number(payload.total || payload.amount || 0);
    const date = payload.date ? new Date(payload.date) : new Date();

    if (total <= 0) return;

    const apAcc = await this.getAccount(orgId, 'Accounts Payable', 'Accounts Payable');
    const purchaseReturnAcc = await this.getAccount(orgId, 'Income', 'Purchase Returns & Rebates');

    const lines = [
      { accountId: apAcc, debit: total, credit: 0, contactId: payload.vendorId, description: `Vendor Debit Note / Credit Application` },
      { accountId: purchaseReturnAcc, debit: 0, credit: total, description: `Purchase Returns & Allowances` }
    ];

    await LedgerService.postTransaction(orgId, creditId, 'VendorCredit', date, lines);
    console.log(`[PostingEngine] Successfully posted GL entry for VendorCredit ${creditId}`);
  }

  // ─── 3. LOGISTICS, INVENTORY & EXPENSES ────────────────────────────────────

  private static async postDeliveryChallan(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const challanId = payload.challanId || payload._id?.toString();
    const totalCost = Number(payload.totalCost || payload.subTotal || payload.total || 0);
    const date = payload.challanDate ? new Date(payload.challanDate) : new Date();

    if (totalCost <= 0) return;

    const cogsAcc = await this.getAccount(orgId, 'Cost of Goods Sold', 'Cost of Goods Sold');
    const invAcc = await this.getAccount(orgId, 'Inventory', 'Inventory Asset');

    const lines = [
      { accountId: cogsAcc, debit: totalCost, credit: 0, description: `COGS: Delivery Challan #${payload.challanNumber || challanId}` },
      { accountId: invAcc, debit: 0, credit: totalCost, description: `Warehouse Stock Dispatch` }
    ];

    await LedgerService.postTransaction(orgId, challanId, 'Invoice', date, lines);
  }

  private static async postInventoryAdjustment(payload: any) {
    const orgId = String(payload.companyId || payload.orgId || ''), id = String(payload.adjustmentId || '');
    if (!orgId || !id) throw new Error('Verified stock adjustment source is required');
    const source = await mongoose.connection.collection('booksinventoryadjustments').findOne({ _id: new mongoose.Types.ObjectId(id), orgId });
    if (!source || source.status !== 'Adjusted') throw new Error('Post the source stock adjustment transaction before publishing its event');
    // Source posting is atomic. Event delivery must not generate another journal.
    return;
  }

  private static async postStockTransferDispatched(payload: any) {
    const orgId = String(payload.companyId || payload.orgId || ''), id = String(payload.transferOrderId || '');
    const transfer = await mongoose.connection.collection('transferorders').findOne({ _id: new mongoose.Types.ObjectId(id), orgId });
    if (!transfer?.dispatchDate) throw new Error('Record the source warehouse dispatch before publishing its event');
  }

  private static async postStockTransferReceived(payload: any) {
    const orgId = String(payload.companyId || payload.orgId || ''), id = String(payload.transferOrderId || '');
    const transfer = await mongoose.connection.collection('transferorders').findOne({ _id: new mongoose.Types.ObjectId(id), orgId });
    if (!transfer || !['In Transit', 'Received'].includes(transfer.status)) throw new Error('Record the source warehouse receipt before publishing its event');
  }

  private static async postLandedCost(payload: any) {
    const orgId = String(payload.companyId || payload.orgId || ''), id = String(payload.landedCostId || '');
    if (!orgId || !mongoose.isValidObjectId(id)) throw new Error('Actual landed-cost source is required');
    const source = await mongoose.connection.collection('bookslandedcosts').findOne({ _id: new mongoose.Types.ObjectId(id), orgId });
    if (!source || source.status !== 'Applied') throw new Error('Apply the atomic source landed-cost workflow before publishing its event');
  }

  private static async postExpense(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const expenseId = payload.expenseId || payload._id?.toString();
    const amount = Number(payload.amount || payload.totalAmount || 0);
    const isPaid = Boolean(payload.isPaid);
    const date = payload.date ? new Date(payload.date) : new Date();

    if (amount <= 0) return;

    const expenseAcc = payload.accountId || await this.getAccount(orgId, 'Expense', 'General Operating Expense');
    const offsetAcc = isPaid
      ? (payload.paidThroughAccountId || await this.getAccount(orgId, 'Bank', 'Bank Account'))
      : await this.getAccount(orgId, 'Accounts Payable', 'Employee & Vendor Payables');

    const lines = [
      { accountId: expenseAcc, debit: amount, credit: 0, description: `Operating Expense #${expenseId}` },
      { accountId: offsetAcc, debit: 0, credit: amount, contactId: payload.vendorId, description: isPaid ? `Bank Payout` : `Accrued Expense Payable` }
    ];

    await LedgerService.postTransaction(orgId, expenseId, 'Expense', date, lines);
    console.log(`[PostingEngine] Successfully posted GL entry for Expense ${expenseId}`);
  }

  private static async postPayroll(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const batchId = payload.batchId || `PAYROLL_${Date.now()}`;
    const batchNumber = payload.batchNumber || batchId;
    const grossTotal = Number(payload.grossTotal || 0);
    const netTotal = Number(payload.netTotal || 0);
    const employerPF = Number(payload.employerPF || 0);
    const employerESI = Number(payload.employerESI || 0);
    const ptTotal = Number(payload.ptTotal || 0);
    const tdsTotal = Number(payload.tdsTotal || 0);
    const date = payload.date ? new Date(payload.date) : new Date();

    if (grossTotal <= 0) return;

    // Accounts
    const salaryExpAcc = await this.getAccount(orgId, 'Expense', 'Salaries & Wages Expense');
    const netPayableAcc = await this.getAccount(orgId, 'Other Current Liability', 'Net Salary Payable');

    const lines: any[] = [
      { accountId: salaryExpAcc, debit: grossTotal, credit: 0, description: `Monthly Gross Payroll (${batchNumber})` }
    ];

    // Employer Overheads (Debits)
    if (employerPF > 0) {
      const employerPfExpAcc = await this.getAccount(orgId, 'Expense', 'Employer PF Contribution Expense');
      lines.push({ accountId: employerPfExpAcc, debit: employerPF, credit: 0, description: `Employer PF Overheads` });
    }
    if (employerESI > 0) {
      const employerEsiExpAcc = await this.getAccount(orgId, 'Expense', 'Employer ESI Contribution Expense');
      lines.push({ accountId: employerEsiExpAcc, debit: employerESI, credit: 0, description: `Employer ESI Overheads` });
    }

    // Credits (Liabilities)
    lines.push({ accountId: netPayableAcc, debit: 0, credit: netTotal, description: `Net Salary Payable (${batchNumber})` });

    const totalDebits = lines.reduce((sum, l) => sum + (l.debit || 0), 0);
    let creditedStatutory = 0;

    if (employerPF > 0) {
      const pfPayableAcc = await this.getAccount(orgId, 'Other Current Liability', 'EPF Payable');
      // Employee PF (Gross - Net - PT - TDS - ESI) + Employer PF
      const estEmployeePF = Math.max(0, grossTotal - netTotal - ptTotal - tdsTotal);
      const totalPF = estEmployeePF + employerPF;
      lines.push({ accountId: pfPayableAcc, debit: 0, credit: totalPF, description: `EPF Employee + Employer Contribution` });
      creditedStatutory += totalPF;
    }

    if (employerESI > 0) {
      const esiPayableAcc = await this.getAccount(orgId, 'Other Current Liability', 'ESIC Payable');
      const totalESI = Math.max(0, employerESI);
      lines.push({ accountId: esiPayableAcc, debit: 0, credit: totalESI, description: `ESIC Contribution` });
      creditedStatutory += totalESI;
    }

    if (ptTotal > 0) {
      const ptPayableAcc = await this.getAccount(orgId, 'Other Current Liability', 'Professional Tax Payable');
      lines.push({ accountId: ptPayableAcc, debit: 0, credit: ptTotal, description: `Professional Tax Withheld` });
      creditedStatutory += ptTotal;
    }

    if (tdsTotal > 0) {
      const tdsPayableAcc = await this.getAccount(orgId, 'Other Current Liability', 'TDS on Salaries Payable');
      lines.push({ accountId: tdsPayableAcc, debit: 0, credit: tdsTotal, description: `TDS Section 192 Withheld` });
      creditedStatutory += tdsTotal;
    }

    // Guarantee exact balance (Total Debits == Total Credits)
    const currentCredits = lines.reduce((sum, l) => sum + (l.credit || 0), 0);
    const balanceDiff = totalDebits - currentCredits;
    if (Math.abs(balanceDiff) > 0.01) {
      const clearingAcc = await this.getAccount(orgId, 'Other Current Liability', 'Payroll Deductions Clearing');
      if (balanceDiff > 0) {
        lines.push({ accountId: clearingAcc, debit: 0, credit: Math.round(balanceDiff * 100) / 100, description: `Statutory Balancing Adjustment` });
      } else {
        lines.push({ accountId: clearingAcc, debit: Math.round(Math.abs(balanceDiff) * 100) / 100, credit: 0, description: `Statutory Balancing Adjustment` });
      }
    }

    await LedgerService.postTransaction(orgId, batchId, 'Expense', date, lines);
    console.log(`[PostingEngine] Successfully posted balanced GL entry for Payroll Batch ${batchId}`);
  }

  private static async postPayrollDisbursed(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const batchId = payload.batchId || `DISBURSE_${Date.now()}`;
    const netTotal = Number(payload.netTotal || 0);
    const date = payload.date ? new Date(payload.date) : new Date();

    if (netTotal <= 0) return;

    const netPayableAcc = await this.getAccount(orgId, 'Other Current Liability', 'Net Salary Payable');
    const bankAcc = payload.bankAccountId || await this.getAccount(orgId, 'Bank', payload.bankName || 'Bank Account');

    const lines = [
      { accountId: netPayableAcc, debit: netTotal, credit: 0, description: `Clear Net Salary Liability (Batch ${batchId})` },
      { accountId: bankAcc, debit: 0, credit: netTotal, description: `Bank Payroll Disbursement (${payload.reference || 'NEFT/RTGS'})` }
    ];

    await LedgerService.postTransaction(orgId, batchId, 'PaymentMade', date, lines);
    console.log(`[PostingEngine] Successfully posted GL entry for PAYROLL_DISBURSED ${batchId}`);
  }

  private static async postEmployeeExpenseApproved(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const claimId = payload.claimId || payload._id?.toString();
    const amount = Number(payload.netClaimAmount || payload.totalAmount || 0);
    const date = payload.date ? new Date(payload.date) : new Date();

    if (amount <= 0) return;

    const expAcc = await this.getAccount(orgId, 'Expense', 'Employee Travel & Operating Expense');
    const liabilityAcc = await this.getAccount(orgId, 'Other Current Liability', 'Employee Reimbursements Payable');

    const lines = [
      { accountId: expAcc, debit: amount, credit: 0, description: `Employee Expense Claim #${payload.claimNumber || claimId}` },
      { accountId: liabilityAcc, debit: 0, credit: amount, description: `Reimbursement Payable to ${payload.employeeName || 'Employee'}` }
    ];

    await LedgerService.postTransaction(orgId, claimId, 'Expense', date, lines);
    console.log(`[PostingEngine] Successfully posted GL entry for EMPLOYEE_EXPENSE_APPROVED ${claimId}`);
  }

  private static async postEmployeeExpenseReimbursed(payload: any) {
    const orgId = payload.companyId || payload.orgId;
    const claimId = payload.claimId || payload._id?.toString();
    const amount = Number(payload.netClaimAmount || payload.totalAmount || 0);
    const date = payload.date ? new Date(payload.date) : new Date();

    if (amount <= 0) return;

    const liabilityAcc = await this.getAccount(orgId, 'Other Current Liability', 'Employee Reimbursements Payable');
    const bankAcc = payload.bankAccountId || await this.getAccount(orgId, 'Bank', 'Bank Account');

    const lines = [
      { accountId: liabilityAcc, debit: amount, credit: 0, description: `Settle Reimbursement Claim #${payload.claimNumber || claimId}` },
      { accountId: bankAcc, debit: 0, credit: amount, description: `Bank Payout for Employee Claim` }
    ];

    await LedgerService.postTransaction(orgId, claimId, 'PaymentMade', date, lines);
    console.log(`[PostingEngine] Successfully posted GL entry for EMPLOYEE_EXPENSE_REIMBURSED ${claimId}`);
  }
}

