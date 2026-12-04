import express from 'express';
import { FiscalYear } from '../models/FiscalYear';
import { buildTenantFilter, resolveStrictOrgId } from '../../../core/utils/tenantFilter';

const router = express.Router();

router.get('/test-fiscal', async (req, res) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    }
    const years = await FiscalYear.find(buildTenantFilter(orgId));
    res.json({ count: years.length, years });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
