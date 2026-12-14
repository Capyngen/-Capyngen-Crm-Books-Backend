import { previewDocumentTax, reviewDocumentTax } from '../services/DocumentTaxSnapshotService';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { Request, Response } from 'express';
import { GstComplianceService } from '../services/GstComplianceService';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';

const getOrgId = (req: any): string => {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  return orgId;
};

export const getGSTR1 = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const month = req.query.month ? Number(req.query.month) : undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;

    const data = await GstComplianceService.getGSTR1Summary(orgId, month, year);
    res.json(data);
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Error generating GSTR-1 summary' });
  }
};

export const getGSTR2B = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const month = req.query.month ? Number(req.query.month) : undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;

    const data = await GstComplianceService.getGSTR2BITCReconciliation(orgId, month, year);
    res.json(data);
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Error generating GSTR-2B reconciliation' });
  }
};

export const getGSTR3B = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const month = req.query.month ? Number(req.query.month) : undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;

    const data = await GstComplianceService.getGSTR3BSummary(orgId, month, year);
    res.json(data);
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Error generating GSTR-3B summary' });
  }
};

export const getTdsReturn = async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const quarter = req.query.quarter ? Number(req.query.quarter) : undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;

    const data = await GstComplianceService.getTdsForm26QSummary(orgId, quarter, year);
    res.json(data);
  } catch (error: any) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Error generating TDS return summary' });
  }
};

export const previewTaxSnapshot = async (req: Request, res: Response) => {
  try { res.json({ success: true, data: await previewDocumentTax(getOrgId(req), String(req.query.kind), String(req.query.sourceId)) }); }
  catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};
export const saveTaxSnapshot = async (req: Request, res: Response) => {
  try { const orgId = getOrgId(req), actor = await getWorkspaceActor(req, orgId); if (!actor) return res.status(401).json({ message: 'Verified tax reviewer is required' });
    res.status(201).json({ success: true, data: await reviewDocumentTax(orgId, actor.id, req.body) }); }
  catch (error: any) { res.status(error.statusCode || 400).json({ message: error.message }); }
};
