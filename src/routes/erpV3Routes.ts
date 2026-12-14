import { Router, Request, Response } from 'express';
import ERPConfig from '../core/models/ERPConfig';
import { EnterpriseV3MasterService } from '../core/services/EnterpriseV3MasterService';
import { PlanQuotaService } from '../core/services/PlanQuotaService';
import { NotificationService } from '../core/services/NotificationService';
import { resolveStrictOrgId } from '../core/utils/tenantFilter';
import { requireProduct } from '../core/middlewares/entitlements';
import { requirePermission } from '../domains/core/middlewares/permissionMiddleware';

const router = Router();

const getOrgId = (req: Request): string => {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) {
    throw Object.assign(new Error('Unauthorized: Organization context is required'), { statusCode: 401 });
  }
  return orgId;
};

const getActorId = (req: Request): string => {
  return String((req as any).user?._id || (req as any).user?.id || (req as any).user?.email || '');
};

// 1. Get Dynamic ERP Configuration
router.get('/config', async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const config = await EnterpriseV3MasterService.getConfig(orgId);
    res.json({ success: true, data: config });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 2. Update Dynamic ERP Configuration
router.put('/config', requirePermission('settings', 'preferences', 'edit'), async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const configurableFields = ['controlProfile', 'tolerances', 'tieredApprovalThresholds', 'statusRegistries', 'taxTable'];
    const values = Object.fromEntries(configurableFields
      .filter(field => Object.hasOwn(req.body ?? {}, field))
      .map(field => [field, req.body[field]]));
    if (Object.keys(values).length === 0) {
      return res.status(400).json({ success: false, message: 'Provide an ERP configuration field to update.' });
    }
    const updated = await ERPConfig.findOneAndUpdate(
      { orgId },
      { $set: values },
      { new: true, upsert: true, runValidators: true }
    );
    res.json({ success: true, data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 3. Query Live 3D ATP
router.get('/atp/:itemId', requireProduct('inventory'), async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const itemId = String(req.params.itemId || '');
    const warehouseId = req.query.warehouseId ? String(req.query.warehouseId) : undefined;
    const atpData = await EnterpriseV3MasterService.calculateATP(orgId, itemId, warehouseId);
    res.json({ success: true, data: atpData });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 4. Flow 1: Inbound Receipt (P2P)
router.post('/inbound/receipt', requireProduct('inventory'), async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = getActorId(req);
    const result = await EnterpriseV3MasterService.executeInboundReceipt({
      ...req.body,
      orgId,
      actor: { userId, role: (req as any).user?.role || 'Warehouse Operator' }
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 5. Flow 2: Outbound Fulfillment (O2C)
router.post('/outbound/fulfill', requireProduct('inventory'), async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = getActorId(req);
    const result = await EnterpriseV3MasterService.executeOutboundFulfillment({
      ...req.body,
      orgId,
      actor: { userId, role: (req as any).user?.role || 'Dispatch Supervisor' }
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 6. Flow 3: Ind AS 115 Hybrid Bundle Allocation
router.post('/subscriptions/ssp-allocate', requireProduct('billing'), async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const result = await EnterpriseV3MasterService.executeIndAS115SSPAllocation({
      ...req.body,
      orgId,
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 7. Flow 5: Cycle Count, ADJ_HOLD & Dual-Witness Scrap
router.post('/audits/cycle-count-scrap', requireProduct('inventory'), async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = getActorId(req);
    const result = await EnterpriseV3MasterService.executeCycleCountAndScrap({
      ...req.body,
      orgId,
      actor: { userId, role: (req as any).user?.role || 'Stock Auditor' }
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 8. Flow 6: Returns & RMA
router.post('/returns/rma', requireProduct('inventory'), async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = getActorId(req);
    const result = await EnterpriseV3MasterService.executeReturnsAndRTO({
      ...req.body,
      orgId,
      actor: { userId, role: (req as any).user?.role || 'RMA Specialist' }
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 9. Flow 10: Finance Operations
router.post('/finance/operation', requireProduct('accounts'), async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = getActorId(req);
    const result = await EnterpriseV3MasterService.executeFinanceOperations({
      ...req.body,
      orgId,
      actor: { userId, role: (req as any).user?.role || 'Finance Executive' }
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 10. Flow 11: Ground Exceptions
router.post('/ground/exception', requireProduct('inventory'), async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = getActorId(req);
    const result = await EnterpriseV3MasterService.executeFlow11GroundExceptions({
      ...req.body,
      orgId,
      actor: { userId, role: (req as any).user?.role || 'Ground Operator' }
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 11. Live Dynamic Plan Quotas & Resource Usage
router.get('/plan-quotas', async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const summary = await PlanQuotaService.getQuotaSummary(orgId);
    res.json({ success: true, data: summary });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 12. Real-Time In-App Notifications
router.get('/notifications', async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = getActorId(req);
    const roleName = String((req as any).user?.role || (req as any).user?.roleName || '');
    const result = await NotificationService.getForUser(orgId, userId, roleName);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/notifications/:id/read', async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = getActorId(req);
    const updated = await NotificationService.markAsRead(orgId, String(req.params.id), userId);
    if (!updated) return res.status(404).json({ success: false, message: 'Notification not found' });
    res.json({ success: true, data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/notifications/read-all', async (req: Request, res: Response) => {
  try {
    const orgId = getOrgId(req);
    const userId = getActorId(req);
    await NotificationService.markAllAsRead(orgId, userId);
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
