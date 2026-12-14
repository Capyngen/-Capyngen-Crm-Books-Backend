import mongoose from 'mongoose';
import Invoice from '../models/Invoice';
import LedgerEntry from '../../books/models/LedgerEntry';
import { lockAccountingState } from '../../books/services/accountingState';

export class InvoiceConsolidationService {
    /**
     * ERP-Level Invoice Consolidation Engine.
     * Merges multiple draft/unbilled invoices into a single Consolidated invoice for corporate clients.
     */
    static async consolidateInvoices(
        orgId: string,
        customerId: string | mongoose.Types.ObjectId,
        invoiceIds: (string | mongoose.Types.ObjectId)[],
        createdBy: string
    ) {
        const session = await mongoose.startSession();
        session.startTransaction();
        try {
            await lockAccountingState(orgId, session);
            if (!Array.isArray(invoiceIds) || invoiceIds.length < 2 || invoiceIds.length > 100 || invoiceIds.some(id => !mongoose.isValidObjectId(id)) || new Set(invoiceIds.map(String)).size !== invoiceIds.length || !mongoose.isValidObjectId(customerId)) throw new Error('Select 2 to 100 distinct actual workspace draft invoices and their customer.');
            // Find source invoices
            const sourceInvoices = await Invoice.find({
                orgId,
                _id: { $in: invoiceIds },
                customer: customerId,
                status: 'Draft',
                approvalStatus: { $nin: ['Pending', 'Rejected'] },
                invoiceType: { $ne: 'Consolidated' }
            }).session(session);

            if (sourceInvoices.length !== invoiceIds.length) {
                throw new Error('Some invoices could not be found, belong to a different customer, or are not in Draft state.');
            }

            if (sourceInvoices.length < 2) {
                throw new Error('At least 2 invoices are required for consolidation.');
            }
            if (await LedgerEntry.exists({ orgId, transactionId: { $in: invoiceIds.map(String) }, status: 'Posted' }).session(session)) throw new Error('Posted invoices cannot be consolidated; resolve their original source correction first.');
            const currency = sourceInvoices[0].currency;
            if (!currency || sourceInvoices.some(invoice => invoice.currency !== currency || invoice.taxWithheldAmount)) throw new Error('Consolidation requires one actual currency and a separate review of any withholding.');
            const selected = sourceInvoices.map(invoice => invoice.get('sourceTaxInput'));
            let sourceTaxInput: any;
            if (selected.some(Boolean)) {
                if (selected.some(value => !value)) throw new Error('Complete tax selections on every draft before merging selected and unselected invoices.');
                const identity = (value: any) => JSON.stringify(['registrationGstin', 'branchId', 'placeOfSupply', 'supplyType', 'reverseCharge', 'counterpartyStatus', 'reportingExchangeRate', 'zeroRatedPayment'].map(key => value.context?.[key] ?? null));
                if (selected.some(value => identity(value) !== identity(selected[0]))) throw new Error('Consolidate only drafts with the same actual registration, supply treatment and reporting rate.');
                sourceTaxInput = { context: { ...selected[0].context, evidence: sourceInvoices.map(invoice => invoice.invoiceNumber).join(', ').slice(0, 1000) },
                    lines: selected.flatMap(value => value.lines.map((line: any) => ({ ...line, taxMasterId: line.taxMasterId || value.taxMasterId }))) };
            }

            // Aggregate items and totals
            let consolidatedItems: any[] = [];
            let totalSubTotal = 0;
            let totalTax = 0;
            let totalAdjustment = 0;
            let totalAmount = 0;
            let totalDiscount = 0;

            const consolidatedFromIds = [];

            for (const inv of sourceInvoices) {
                consolidatedItems = consolidatedItems.concat(inv.items);
                totalSubTotal += inv.subTotal;
                totalTax += inv.taxTotal || 0;
                totalAdjustment += inv.adjustment || 0;
                totalAmount += inv.total;
                totalDiscount += inv.discount || 0;
                consolidatedFromIds.push(inv._id);
            }

            // Create the new consolidated invoice
            const consolidatedInvoice = new Invoice({
                orgId, companyId: orgId, currency, source: sourceInvoices[0].source,
                sourceTaxInput,
                customer: customerId,
                invoiceNumber: `CONSOL-${Date.now()}`,
                invoiceDate: new Date(),
                status: 'Draft',
                invoiceType: 'Consolidated',
                items: consolidatedItems,
                subTotal: totalSubTotal,
                taxTotal: totalTax,
                adjustment: totalAdjustment,
                discount: totalDiscount,
                total: totalAmount,
                balanceDue: totalAmount,
                createdBy: createdBy,
                consolidatedFrom: consolidatedFromIds,
                notes: `Consolidated from ${sourceInvoices.length} invoices.`
            });

            await consolidatedInvoice.save({ session });

            // Mark source invoices as Void or link them securely (we'll mark them Void so they don't count towards AR twice)
            for (const inv of sourceInvoices) {
                inv.status = 'Void';
                inv.notes = (inv.notes || '') + `\nMerged into Consolidated Invoice: ${consolidatedInvoice.invoiceNumber}`;
                await inv.save({ session });
            }

            await session.commitTransaction();
            return consolidatedInvoice;
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    }
}
