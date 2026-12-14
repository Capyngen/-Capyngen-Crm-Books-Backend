import { taxAccess } from '../services/TaxAccess';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import express from 'express';
import { importGstStatement, listGstStatements, reconcileGstRow, reviewGstItc } from '../services/GstStatementService';
import { listTaxRegistrations, saveTaxRegistration } from '../services/TaxRegistrationService';
import { listTaxCash, recordTaxDeposit, allocateTaxDeposit, reverseTaxCashEvent } from '../services/TaxCashService';
import { previewTaxReturnEvidence, prepareTaxReturnEvidence, recordTaxFilingEvidence, TaxReturnPreparation } from '../services/TaxReturnEvidenceService';
import mongoose from 'mongoose';
import {
  previewTaxSnapshot, saveTaxSnapshot, getGSTR1,
  getGSTR2B,
  getGSTR3B,
  getTdsReturn
} from '../controllers/gstComplianceController';

const router = express.Router();

router.use(async (req, _res, next) => { try { await taxAccess(req, 'tax_compliance', req.method === 'GET' ? 'view' : 'approve'); next(); } catch (error) { next(error); } });
router.get('/snapshots/preview', previewTaxSnapshot);
router.post('/snapshots', saveTaxSnapshot);
router.get('/registrations', async (req, res, next) => {
  try { res.json({ data: await listTaxRegistrations(resolveStrictOrgId(req)!) }); } catch (error) { next(error); }
});
router.post('/registrations', async (req, res, next) => {
  try { const orgId = resolveStrictOrgId(req)!, actor = await getWorkspaceActor(req, orgId);
    if (!actor) return res.status(401).json({ message: 'Verified tax reviewer is required' });
    res.status(201).json({ data: await saveTaxRegistration(orgId, actor.id, req.body) }); } catch (error) { next(error); }
});
router.get('/statements', async (req, res, next) => {
  try { res.json({ data: await listGstStatements(resolveStrictOrgId(req)!, req.query.period, req.query.page) }); } catch (error) { next(error); }
});
router.post('/statements', async (req, res, next) => {
  try { const orgId = resolveStrictOrgId(req)!, actor = await getWorkspaceActor(req, orgId);
    if (!actor) return res.status(401).json({ message: 'Verified tax reviewer is required' });
    res.status(201).json({ data: await importGstStatement(orgId, actor.id, req.body) }); } catch (error) { next(error); }
});
router.get('/statements/reconcile', async (req, res, next) => {
  try { res.json({ data: await reconcileGstRow(resolveStrictOrgId(req)!, String(req.query.statementId), String(req.query.rowId), String(req.query.kind), String(req.query.sourceId)) }); } catch (error) { next(error); }
});
router.post('/statements/itc-reviews', async (req, res, next) => {
  try { const orgId = resolveStrictOrgId(req)!, actor = await getWorkspaceActor(req, orgId);
    if (!actor) return res.status(401).json({ message: 'Verified tax reviewer is required' });
    res.status(201).json({ data: await reviewGstItc(orgId, actor.id, req.body) }); } catch (error) { next(error); }
});
router.get('/gstr-1', getGSTR1);
router.get('/returns/preview', async (req, res, next) => {
  try { res.json({ data: await previewTaxReturnEvidence(resolveStrictOrgId(req)!, req.query) }); } catch (error) { next(error); }
});
router.get('/returns/preparations/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Select an actual preparation version' });
    const data = await TaxReturnPreparation.findOne({ orgId: resolveStrictOrgId(req), _id: req.params.id }).lean();
    if (!data) return res.status(404).json({ message: 'Preparation is unavailable in this workspace' });
    res.json({ data });
  } catch (error) { next(error); }
});
for (const [path, handler] of [['prepare', prepareTaxReturnEvidence], ['acknowledgements', recordTaxFilingEvidence]] as const) {
  router.post('/returns/' + path, async (req, res, next) => {
    try { const orgId = resolveStrictOrgId(req)!, actor = await getWorkspaceActor(req, orgId);
      if (!actor) return res.status(401).json({ message: 'Verified tax reviewer is required' });
      res.status(201).json({ data: await handler(orgId, actor.id, req.body) }); } catch (error) { next(error); }
  });
}
router.get('/cash-ledger', async (req, res, next) => {
  try { res.json({ data: await listTaxCash(resolveStrictOrgId(req)!, req.query.page) }); } catch (error) { next(error); }
});
for (const [path, handler] of [['deposits', recordTaxDeposit], ['allocations', allocateTaxDeposit], ['reversals', reverseTaxCashEvent]] as const) {
  router.post('/cash-ledger/' + path, async (req, res, next) => {
    try { const orgId = resolveStrictOrgId(req)!, actor = await getWorkspaceActor(req, orgId);
      if (!actor) return res.status(401).json({ message: 'Verified tax reviewer is required' });
      res.status(201).json({ data: await handler(orgId, actor.id, req.body) }); } catch (error) { next(error); }
  });
}
router.get('/gstr-2b', getGSTR2B);
router.get('/gstr-3b', getGSTR3B);
router.get('/tds-26q', getTdsReturn);

export default router;
