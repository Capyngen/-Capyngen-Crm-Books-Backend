import mongoose from 'mongoose';
import Invoice from '../../billing/models/Invoice';
import Branch from '../models/Branch';
import LedgerEntry from '../models/LedgerEntry';
import AuditLog from '../models/AuditLog';
import { buildTenantFilter } from '../../../core/utils/tenantFilter';
import { lockAccountingState } from './accountingState';
import { validateTransactionLock } from './transactionLockService';
import { v4 as uuidv4 } from 'uuid';

const fail = (message: string, statusCode = 409) => Object.assign(new Error(message), { statusCode });
export class BulkUpdateService {
  static async bulkUpdateInvoices(orgId: string, userId: string, invoiceIds: string[], updateData: any) {
    if (!orgId || !userId) throw fail('Authenticated workspace and actor are required', 401);
    if (!Array.isArray(invoiceIds) || !invoiceIds.length || invoiceIds.length > 100 || new Set(invoiceIds).size !== invoiceIds.length || invoiceIds.some(id => !mongoose.isValidObjectId(id)))
      throw fail('Select between 1 and 100 distinct invoices', 400);
    if (!updateData || Object.keys(updateData).some(key => key !== 'branchId') || !mongoose.isValidObjectId(updateData.branchId))
      throw fail('Select a valid branch for reassignment', 400);
    const batchId = uuidv4();
    return mongoose.connection.transaction(async session => {
      await lockAccountingState(orgId, session);
      const branch = await Branch.findOne({ _id: updateData.branchId, orgId, isActive: true }).session(session);
      if (!branch) throw fail('Active branch not found in this workspace', 404);
      const invoices = await Invoice.find({ $and: [buildTenantFilter(orgId), { _id: { $in: invoiceIds } }] }).session(session);
      if (invoices.length !== invoiceIds.length) throw fail('One or more invoices were not found in this workspace', 404);
      const postings = await LedgerEntry.exists({ orgId, transactionId: { $in: invoiceIds } }).session(session);
      if (postings || invoices.some(invoice => invoice.status !== 'Draft')) throw fail('Only unposted drafts can change branch. Issued invoice accounting dimensions are retained');
      let updatedCount = 0;
      for (const invoice of invoices) {
        await validateTransactionLock(orgId, 'Sales', invoice.invoiceDate);
        if (String(invoice.branchId || '') === String(branch._id)) continue;
        const previous = invoice.branchId;
        invoice.branchId = branch._id; await invoice.save({ session });
        await AuditLog.create([{ orgId, userId, module: 'Invoice', action: 'Update', recordId: invoice._id,
          oldValues: { branchId: previous }, newValues: { branchId: branch._id }, batchId, reason: 'Bulk branch reassignment of unposted draft' }], { session });
        updatedCount++;
      }
      return { batchId, updatedCount };
    });
  }
}
