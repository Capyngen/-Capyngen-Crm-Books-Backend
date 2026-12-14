import { requestContext } from '../../../context';
import { LedgerService } from '../services/ledgerService';
import { Request, Response } from 'express';
import { Journal } from '../models/Journal';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import mongoose from 'mongoose';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { validateTransactionLock } from '../services/transactionLockService';
import LedgerEntry from '../models/LedgerEntry';
import { resolveManualJournalAccounts } from '../services/manualJournalAccounts';

const purchaseMatchingVoucher = /^JRN-(PurchaseReceipt|PurchaseReceiptReturn|BilledSupplierReturn|TransferDispatch|TransferReceipt|Bill|BillReversal|PaymentMade|PaymentMadeReversal|VendorCredit|VendorCreditRefund|VendorCreditReversal)-[a-f0-9]{24}$/i;

export const getJournals = async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).org?._id?.toString() || req.headers?.['x-org-id'] || requestContext.getStore()?.orgId;
    if (!orgId) return res.status(401).json({ message: 'Organization context is required' });
    const filter = buildTenantFilter(String(orgId));
    const journals = await Journal.find(filter).sort({ date: -1, createdAt: -1 });
    res.json(journals);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const getJournalById = async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).org?._id?.toString() || req.headers?.['x-org-id'] || requestContext.getStore()?.orgId;
    if (!orgId) return res.status(401).json({ message: 'Organization context is required' });
    const filter: any = { _id: req.params.id };
    if (orgId) {
      filter.$or = [{ orgId }, { companyId: orgId }];
    }
    const journal = await Journal.findOne(filter);
    if (!journal) return res.status(404).json({ message: 'Journal not found' });
    res.json(journal);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createJournal = async (req: Request, res: Response) => {
  try {
    if (['reconciliationKey', 'reconciliationHash', 'reversalOfId', 'reversedById', 'executionRevision'].some(field => Object.hasOwn(req.body, field))) {
      return res.status(400).json({ message: 'Journal source links are maintained by their accounting workflow' });
    }
    const { orgId, user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);
    if (!orgId || !userId) return res.status(401).json({ message: 'An authenticated organization is required' });

    let journalNumber = req.body.journalNumber;
    if (!journalNumber) {
      const count = await Journal.countDocuments({ $or: [{ orgId }, { companyId: orgId }] });
      journalNumber = `JRN-${String(count + 1).padStart(5, '0')}`;
    }

    const notes = req.body.notes || 'Manual Journal entry';
    const reportingMethod = req.body.reportingMethod || 'accrual';
    const lineItems = (req.body.lineItems || req.body.lines || []).map((l: any) => ({
      account: l.account || l.accountName,
      description: l.description || '',
      debits: Number(l.debits ?? l.debit ?? 0),
      credits: Number(l.credits ?? l.credit ?? 0),
      contact: l.contact,
      costCenter: l.costCenter,
      department: l.department
    }));

    const journal = new Journal({
      ...req.body,
      journalNumber,
      notes,
      reportingMethod,
      lineItems,
      orgId,
      companyId: orgId,
      isManual: true
    });
    
    // Double-entry validation
    const totalDebit = (journal.lineItems as any[]).reduce((sum: number, l: any) => sum + (l.debits || 0), 0);
    const totalCredit = (journal.lineItems as any[]).reduce((sum: number, l: any) => sum + (l.credits || 0), 0);
    if (!lineItems.length || lineItems.some((line: any) => !line.account || !Number.isFinite(line.debits) || !Number.isFinite(line.credits) ||
        line.debits < 0 || line.credits < 0 || (line.debits > 0 && line.credits > 0)) ||
        !Number.isFinite(totalDebit) || totalDebit <= 0 || Math.round(totalDebit * 100) !== Math.round(totalCredit * 100)) {
      return res.status(400).json({ message: `Double-entry violation: Debits (${totalDebit}) do not equal Credits (${totalCredit})` });
    }

    const requestedStatus = req.body.status || 'Published';
    if (!['Draft', 'Published'].includes(requestedStatus)) return res.status(400).json({ message: 'Create the journal as Draft or Published' });
    journal.subTotal = totalDebit;
    journal.total = totalDebit;
    let finalStatus = requestedStatus;
    let finalApprovalStatus = 'Approved';

    if (requestedStatus === 'Draft') {
      finalStatus = 'Draft';
      finalApprovalStatus = 'Draft';
    } else {
      const evalResult = await ApprovalWorkflowService.evaluateApprovalNeed(
        orgId,
        'manual_journals',
        totalDebit,
        user,
        userRole
      );

      if (evalResult.requiresApproval) {
        finalStatus = 'Draft';
        finalApprovalStatus = 'Pending';
      } else {
        finalStatus = 'Published';
        finalApprovalStatus = 'Approved';
      }
    }

    journal.status = finalStatus;
    (journal as any).approvalStatus = finalApprovalStatus;

    const savedJournal = await mongoose.connection.transaction(async session => {
    await validateTransactionLock(orgId, 'Accountant', journal.date);
    await resolveManualJournalAccounts(orgId, journal.lineItems, session);
    const savedJournal = await new Journal(journal.toObject()).save({ session });

    if (finalApprovalStatus === 'Pending') {
      await ApprovalWorkflowService.submitForApproval({
        orgId,
        module: 'manual_journals',
        documentId: savedJournal._id.toString(),
        documentNumber: journalNumber,
        amount: totalDebit,
        customerOrVendorName: 'Manual General Ledger Entry',
        requestedBy: userId || 'system',
        requestedByName: user?.displayName || user?.name || user?.email,
        creatorRoleId: roleId
      }, session);
    } else if (savedJournal.status !== 'Draft') {
      const ledgerLines = (savedJournal.lineItems as any[]).map((l: any) => ({
        accountId: l.account,
        debit: l.debits || 0,
        credit: l.credits || 0,
        contactId: l.contact || undefined
      }));

      await LedgerService.postTransaction(
        orgId,
        savedJournal._id.toString(),
        'Manual Journal',
        savedJournal.date,
        ledgerLines,
        { session }
      );
    }
    return savedJournal;
    });

    res.status(201).json(savedJournal);
  } catch (error: any) {
    res.status(400).json({ message: error.message || 'Bad Request' });
  }
};

export const updateJournal = async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).org?._id?.toString() || req.headers?.['x-org-id'] || requestContext.getStore()?.orgId;
    if (!orgId) return res.status(401).json({ message: 'Organization context is required' });
    const filter = { _id: req.params.id, $or: [{ orgId }, { companyId: orgId }] };
    if (await Journal.exists({ ...filter, journalNumber: purchaseMatchingVoucher })) {
      return res.status(409).json({ message: 'This journal is generated by purchase matching' });
    }

    const original = await Journal.findOne(filter);
    if (!original) return res.status(404).json({ message: 'Journal not found' });
    if (original.status !== 'Draft') return res.status(409).json({ message: 'Reverse the published journal before recording a correction' });
    if (original.approvalStatus === 'Pending') return res.status(409).json({ message: 'Resolve the pending approval before editing this journal' });
    if (Object.keys(req.body).some(field => field.startsWith('$') || ['orgId', 'companyId', '_id', 'reversalOfId', 'reversedById', 'reconciliationKey', 'reconciliationHash', 'executionRevision'].includes(field)) ||
        (req.body.status && !['Draft', 'Published'].includes(req.body.status))) return res.status(409).json({ message: 'Use journal reversal to correct posted entries' });
    await validateTransactionLock(String(orgId), 'Accountant', original.date);
    const { user, userId, userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);
    const updatedJournal = await mongoose.connection.transaction(async session => {
      const candidate = await Journal.findOne({ ...filter, status: 'Draft' }).session(session);
      if (!candidate) throw new Error('The journal changed. Refresh before saving.');
      candidate.set(req.body);
      const debit = candidate.lineItems.reduce((sum: number, line: any) => sum + line.debits, 0);
      const credit = candidate.lineItems.reduce((sum: number, line: any) => sum + line.credits, 0);
      if (!candidate.lineItems.length || !Number.isFinite(debit) || debit <= 0 || Math.round(debit * 100) !== Math.round(credit * 100) ||
          candidate.lineItems.some((line: any) => !line.account || !Number.isFinite(line.debits) || !Number.isFinite(line.credits) ||
            line.debits < 0 || line.credits < 0 || (line.debits > 0 && line.credits > 0))) throw new Error('Enter balanced non-negative journal lines.');
      await validateTransactionLock(String(orgId), 'Accountant', candidate.date);
      await resolveManualJournalAccounts(String(orgId), candidate.lineItems, session);
      const publish = req.body.status === 'Published';
      const decision = publish ? await ApprovalWorkflowService.evaluateApprovalNeed(String(orgId), 'manual_journals', debit, user, userRole) : null;
      candidate.status = publish && !decision?.requiresApproval ? 'Published' : 'Draft';
      candidate.approvalStatus = decision?.requiresApproval ? 'Pending' : publish ? 'Approved' : 'Draft';
      candidate.total = debit;
      candidate.subTotal = debit;
      await candidate.save({ session });
      if (decision?.requiresApproval) await ApprovalWorkflowService.submitForApproval({ orgId: String(orgId), module: 'manual_journals',
        documentId: String(candidate._id), documentNumber: candidate.journalNumber, amount: debit,
        requestedBy: userId, requestedByName: user?.name || user?.email, creatorRoleId: roleId }, session);
      else if (publish) await LedgerService.postTransaction(String(orgId), String(candidate._id), 'Manual Journal', candidate.date,
        candidate.lineItems.map((line: any) => ({ accountId: line.account, debit: line.debits, credit: line.credits, contactId: line.contact })), { session });
      return candidate;
    });
    if (!updatedJournal) return res.status(404).json({ message: 'Journal not found' });
    res.json(updatedJournal);
  } catch (error: any) {
    res.status(400).json({ message: error.message || 'Bad Request' });
  }
};

export const deleteJournal = async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).org?._id?.toString() || req.headers?.['x-org-id'] || requestContext.getStore()?.orgId;
    if (!orgId) return res.status(401).json({ message: 'Organization context is required' });
    const filter = { _id: req.params.id, $or: [{ orgId }, { companyId: orgId }] };
    if (await Journal.exists({ ...filter, journalNumber: purchaseMatchingVoucher })) {
      return res.status(409).json({ message: 'This journal is generated by purchase matching' });
    }

    const original = await Journal.findOne(filter);
    if (original && original.status !== 'Draft') return res.status(409).json({ message: 'Reverse the published journal to preserve its accounting history' });
    if (original?.approvalStatus === 'Pending') return res.status(409).json({ message: 'Resolve the pending approval before deleting this journal' });
    if (original) await validateTransactionLock(String(orgId), 'Accountant', original.date);
    const deletedJournal = await Journal.findOneAndDelete({ ...filter, status: 'Draft' });
    if (!deletedJournal) return res.status(404).json({ message: 'Journal not found' });
    res.json({ message: 'Journal deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const reverseJournal = async (req: Request | any, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ message: 'Organization context is required' });
    const { id } = req.params;
    const { reversalDate, reversalReason } = req.body;

    const savedReversal = await mongoose.connection.transaction(async session => {
    const originalJournal = await Journal.findOneAndUpdate({ _id: id, ...buildTenantFilter(orgId) },
      { $inc: { executionRevision: 1 } }, { session, returnDocument: 'after', timestamps: false });
    if (!originalJournal) throw new Error('Journal not found');
    if (purchaseMatchingVoucher.test(originalJournal.journalNumber)) {
      throw new Error('This journal is generated by purchase matching');
    }
    if (originalJournal.status === 'Reversed' && originalJournal.reversedById) {
      return Journal.findOne({ _id: originalJournal.reversedById, ...buildTenantFilter(orgId) }).session(session);
    }
    if (originalJournal.status !== 'Published') throw new Error('Only a published journal can be reversed');
    const originalLedger = await LedgerEntry.findOne({ orgId, transactionId: String(originalJournal._id) }).session(session);
    if (!originalLedger) throw new Error('Reconcile the original journal posting before reversal');

    const reversedLineItems = (originalJournal.lineItems as any[]).map((item: any) => ({
      account: item.account,
      description: `Reversal of ${originalJournal.journalNumber} - ${item.description || ''}`,
      contact: item.contact,
      debits: item.credits, // Swap debits and credits
      credits: item.debits,
      costCenter: item.costCenter,
      department: item.department
    }));

    const reversalJournal = new Journal({
      orgId,
      date: new Date(reversalDate || new Date()),
      journalNumber: `${originalJournal.journalNumber}-REV`,
      referenceNumber: originalJournal.journalNumber,
      notes: reversalReason || `Reversal of journal ${originalJournal.journalNumber}`,
      reportingMethod: originalJournal.reportingMethod,
      currency: originalJournal.currency,
      lineItems: reversedLineItems,
      subTotal: originalJournal.subTotal,
      total: originalJournal.total,
      status: 'Published',
      reversalOfId: originalJournal._id
    });

    const savedReversal = await reversalJournal.save({ session });

    // Mark original as reversed
    originalJournal.status = 'Reversed';
    originalJournal.reversedById = savedReversal._id as any;
    originalJournal.reversalReason = reversalReason;
    await originalJournal.save({ session });

    // Post reversal entries to Ledger
    const ledgerLines = (savedReversal.lineItems as any[]).map((l: any) => ({
      accountId: l.account,
      debit: l.debits || 0,
      credit: l.credits || 0,
      contactId: l.contact || undefined
    }));

    await LedgerService.postTransaction(
      orgId,
      savedReversal._id.toString(),
      'Manual Journal Reversal',
      savedReversal.date,
      ledgerLines,
      { session }
    );
    return savedReversal;
    });

    res.status(201).json(savedReversal);
  } catch (error: any) {
    res.status(400).json({ message: error.message || 'Error reversing journal' });
  }
};
