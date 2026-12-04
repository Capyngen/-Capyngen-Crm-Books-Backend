import { Request, Response } from 'express';
import { CustomerPortalService } from '../../billing/services/CustomerPortalService';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

export const getSecurePortalLink = async (req: Request, res: Response) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const origin = (req.headers.origin as string) || (req.get('host') ? `${req.protocol}://${req.get('host')}` : process.env.FRONTEND_URL || '');
    const link = await CustomerPortalService.generateSecurePortalLink(
      req.params.customerId as string,
      tenantFilter,
      origin
    );
    res.status(200).json({ success: true, link });
  } catch (e: any) {
    res.status(400).json({ success: false, message: e.message });
  }
};

export const getStatementOfAccount = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = (req as any).portalOrgId || resolveStrictOrgId(req) || undefined;
    const soa = await CustomerPortalService.getStatementOfAccount(
      req.params.customerId as string,
      new Date(startDate as string),
      new Date(endDate as string),
      orgId
    );
    res.status(200).json({ success: true, data: soa });
  } catch (e: any) {
    res.status(400).json({ success: false, message: e.message });
  }
};

export const getOpenInvoices = async (req: Request, res: Response) => {
  try {
    const orgId = (req as any).portalOrgId || resolveStrictOrgId(req) || undefined;
    const invoices = await CustomerPortalService.getOpenInvoices(req.params.customerId as string, orgId);
    res.status(200).json({ success: true, data: invoices });
  } catch (e: any) {
    res.status(400).json({ success: false, message: e.message });
  }
};
