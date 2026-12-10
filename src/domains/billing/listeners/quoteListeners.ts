import { eventBus, EVENTS } from '../../../core/events/eventBus';
import Quote from '../models/Quote';
import mongoose from 'mongoose';
import { NotificationService } from '../../../core/services/NotificationService';

// Listen to CRM_DEAL_WON and generate a Draft Quote (idempotent on crmDealId / idempotencyKey)
eventBus.on(EVENTS.CRM_DEAL_WON, async (payload: { dealData: any, companyId: string, createdQuoteOut?: any }) => {
  try {
    const { dealData, companyId } = payload;
    const { customerId, dealName, dealAmount, crmDealId, crmClientId, idempotencyKey } = dealData;

    const dedupeConditions: any[] = [];
    if (idempotencyKey) dedupeConditions.push({ idempotencyKey });
    if (crmDealId) dedupeConditions.push({ crmDealId });

    if (dedupeConditions.length > 0) {
      const existing = await Quote.findOne({
        $or: [{ orgId: companyId }, { companyId }],
        $and: [{ $or: dedupeConditions }],
      });
      if (existing) {
        payload.createdQuoteOut = existing;
        return;
      }
    }

    const quoteNumber = `QT-CRM-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const custId = mongoose.Types.ObjectId.isValid(customerId)
      ? new mongoose.Types.ObjectId(customerId)
      : new mongoose.Types.ObjectId();

    const quote = new Quote({
      companyId,
      orgId: companyId,
      customer: custId,
      quoteNumber,
      quoteDate: new Date(),
      expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      referenceNumber: dealName || 'Inbound CRM Deal',
      items: [
        {
          description: `Generated from CRM Deal: ${dealName || 'Won Deal'}`,
          quantity: 1,
          rate: Number(dealAmount) || 0,
          amount: Number(dealAmount) || 0
        }
      ],
      subTotal: Number(dealAmount) || 0,
      total: Number(dealAmount) || 0,
      status: 'Draft',
      approvalStatus: 'Draft',
      source: 'crm',
      ...(crmClientId ? { crmClientId: String(crmClientId) } : {}),
      ...(crmDealId ? { crmDealId: String(crmDealId) } : {}),
      ...(idempotencyKey ? { idempotencyKey: String(idempotencyKey) } : {}),
    });

    await quote.save();
    payload.createdQuoteOut = quote;
    console.log(`[Integration] Successfully generated Quote ${quoteNumber} from CRM deal "${dealName}"`);

    NotificationService.notifyAdmins({
      orgId: String(companyId),
      type: 'crm_deal',
      title: `New CRM Draft Quote: ${quoteNumber}`,
      message: `CRM Deal "${dealName || 'Won Deal'}" (Amount: ${Number(dealAmount) || 0}) created Draft Quote ${quoteNumber}. Please review and send.`,
      module: 'quotes',
      entityId: String(quote._id),
      entityNumber: quoteNumber,
      link: `/books/sales/quotes/${quote._id}`,
      sendAdminEmail: true,
      emailSubject: `Action Required: New CRM Draft Quote ${quoteNumber}`,
      emailDetails: [
        { label: 'Quote Number', value: quoteNumber },
        { label: 'Deal Name', value: String(dealName || 'CRM Won Deal') },
        { label: 'Amount', value: String(Number(dealAmount) || 0) },
        { label: 'Status', value: 'Draft (Ready for Review)' },
      ],
    }).catch(() => {});
  } catch (error: any) {
    console.error(`[Integration Error] Failed to generate Quote from CRM Deal:`, error.message);
    throw error;
  }
});
