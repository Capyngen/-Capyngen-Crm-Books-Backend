import { Request, Response } from 'express';
import { TreasuryForecastService } from '../services/TreasuryForecastService';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';

const getOrgId = (req: any): string => {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  return orgId;
};

export const getCashForecast = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const horizon = Number(req.query.days) || 90;

    const forecast = await TreasuryForecastService.getTreasuryForecast(orgId, horizon);
    res.json(forecast);
  } catch (error: any) {
    res.status(500).json({ message: error.message || 'Error generating cash forecast' });
  }
};
