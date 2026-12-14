import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { ApprovalWorkflowService, SUPPORTED_APPROVAL_MODULES } from '../../../core/services/ApprovalWorkflowService';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { VendorAdvance } from '../../books/services/VendorAdvanceService';
import { ApprovalRequest } from '../../../core/models/ApprovalRequest';
import { Role } from '../models/Role';
import { UserOrganization } from '../models/UserOrganization';
import { requestContext } from '../../../context';

/**
 * Helper to format roles/designations and prevent raw ObjectId hex leakage
 */
const formatRole = (roleOrDesig: any, defaultRole: string = 'Staff'): string => {
  if (!roleOrDesig) return defaultRole;
  if (typeof roleOrDesig === 'object' && roleOrDesig !== null) {
    return roleOrDesig.name || roleOrDesig.title || defaultRole;
  }
  const s = String(roleOrDesig).trim();
  if (mongoose.isValidObjectId(s) || /^[a-f0-9]{24}$/i.test(s)) {
    return defaultRole; // Never expose raw ObjectIds as roles
  }
  return s;
};

/**
 * Helper to resolve user, orgId, and userRole from context & request
 */
async function resolveAuthContext(req: Request) {
  const contextStore = requestContext.getStore();
  const orgId = (req as any).org?._id?.toString() || contextStore?.orgId || (req as any).user?.companyId || req.headers['x-org-id'] as string;
  const user = (req as any).user || {
    id: contextStore?.userId,
    role: contextStore?.isAdmin ? 'Admin' : 'User',
    isAdmin: contextStore?.isAdmin
  };

  const userId = user._id?.toString() || user.id || contextStore?.userId;

  let roleId = contextStore?.roleId;
  let userRole: any = null;

  if (orgId && (userId || (user as any).email)) {
    const conditions: any[] = [];
    if (userId) {
      if (mongoose.isValidObjectId(userId)) {
        conditions.push({ userId: new mongoose.Types.ObjectId(userId) });
      }
      conditions.push({ userId: userId.toString() });
    }
    if ((user as any).email) {
      conditions.push({ email: (user as any).email.toLowerCase() });
    }
    const userOrg = await UserOrganization.findOne({ orgId, $or: conditions }).populate('roleId').lean();
    if (userOrg) {
      if (userOrg.isAdmin) {
        user.isAdmin = true;
        user.role = 'Admin';
      }
      if (userOrg.roleId) {
        userRole = userOrg.roleId;
        roleId = (userOrg.roleId as any)._id?.toString();
      }
    }

    // Resolve user's actual human name from this tenant's employee profile if only email was provided
    if ((user as any).email && (!user.name || user.name === (user as any).email)) {
      try {
        const emp = await mongoose.connection.collection('employees').findOne({
          email: (user as any).email.toLowerCase(),
          $or: [
            { orgId },
            ...(mongoose.isValidObjectId(orgId) ? [{ orgId: new mongoose.Types.ObjectId(orgId) }] : []),
            { companyId: orgId },
            ...(mongoose.isValidObjectId(orgId) ? [{ companyId: new mongoose.Types.ObjectId(orgId) }] : [])
          ]
        });
        if (emp) {
          user.name = emp.displayName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.name;
          user.displayName = user.name;
          user.role = emp.role || user.role;
        }
      } catch (e) {}
    }
  }

  if (!userRole && roleId) {
    userRole = await Role.findById(roleId).lean();
  }

  return { orgId, user, userRole, roleId };
}

/**
 * GET /api/v1/approvals/rules
 * Fetch all module rules for the current organization
 */
export const getRules = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await resolveAuthContext(req);
    if (!orgId) return res.status(400).json({ success: false, message: 'Missing orgId' });

    const rules = await ApprovalWorkflowService.getAllModuleRules(orgId);
    const roles = await Role.find({ orgId }).select('_id name description parentRoleId').lean();

    res.status(200).json({
      success: true,
      data: {
        rules,
        roles
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/approvals/rules/:module
 * Update approval rule configuration for a module
 */
export const updateRule = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId } = await resolveAuthContext(req);
    if (!orgId) return res.status(400).json({ success: false, message: 'Missing orgId' });

    // A role named "HR Admin" or "Product Owner" is not a workspace administrator.
    const actor = await getWorkspaceActor(req, String(orgId));
    if (!actor?.isAdmin) {
      return res.status(403).json({ success: false, message: 'Forbidden: Only workspace Admin/Owner can modify approval rules' });
    }

    const module = req.params.module as string;
    const {
      thresholdAmount,
      autoApproveBelowThreshold,
      requireParentRoleApproval,
      approverRoles,
      isActive
    } = req.body;

    const updated = await ApprovalWorkflowService.setModuleRule(orgId, module, {
      thresholdAmount: Number(thresholdAmount || 0),
      autoApproveBelowThreshold,
      requireParentRoleApproval,
      approverRoles,
      isActive
    });

    res.status(200).json({ success: true, data: updated, message: `Approval rule for ${module} updated successfully` });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/approvals/pending
 * Get list of pending approval requests that the logged-in user is authorized to approve
 */
export const getPendingApprovals = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userRole } = await resolveAuthContext(req);
    if (!orgId) return res.status(400).json({ success: false, message: 'Missing orgId' });

    const pendingRequests = await ApprovalWorkflowService.getPendingApprovals(orgId, user, userRole);
    res.status(200).json({ success: true, data: pendingRequests });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/approvals/pending-count
 * Quick count of pending approvals for navbar notification badges
 */
export const getPendingCount = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userRole } = await resolveAuthContext(req);
    if (!orgId) return res.status(200).json({ success: true, count: 0 });

    const pendingRequests = await ApprovalWorkflowService.getPendingApprovals(orgId, user, userRole);
    res.status(200).json({ success: true, count: pendingRequests.length });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/approvals/document/:module/:documentId
 * Get current approval request details for a specific document
 */
export const getDocumentApprovalStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userRole } = await resolveAuthContext(req);
    const module = req.params.module as string;
    const documentId = req.params.documentId as string;

    const request = await ApprovalRequest.findOne({ orgId, module, entityId: documentId }).lean();
    if (!request) {
      return res.status(200).json({ success: true, data: null, canApprove: false });
    }

    const canApprove = ApprovalWorkflowService.canUserApprove(request as any, user, userRole);

    res.status(200).json({
      success: true,
      data: request,
      canApprove
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/approvals/timeline/:module/:documentId
 * Get complete end-to-end Activity History & Approval Audit Trail Timeline
 */
export const getDocumentTimeline = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId: rawOrgId, user, userRole } = await resolveAuthContext(req);
    const orgId = rawOrgId;
    if (!orgId) return res.status(401).json({ success: false, message: 'Missing organization context' });
    const orgObjId = mongoose.isValidObjectId(orgId) ? new mongoose.Types.ObjectId(orgId) : null;
    const module = (req.params.module as string || '').toLowerCase();
    const documentId = req.params.documentId as string;

    // Strict multi-tenant query condition
    const orgCondition: any = {
      $or: [
        { orgId },
        ...(orgObjId ? [{ orgId: orgObjId }] : []),
        { companyId: orgId },
        ...(orgObjId ? [{ companyId: orgObjId }] : [])
      ]
    };

    const request = await ApprovalRequest.findOne({ orgId, module, entityId: documentId });

    // Lookup real document across collections scoped strictly to this tenant
    let doc: any = null;
    try {
      const collections = [
        module,
        module.replace(/_/g, ''),
        module.replace(/s$/, ''),
        'quotes', 'paymentsreceived', 'recurringbills', 'recurringinvoices', 'recurringexpenses',
        'invoices', 'salesorders', 'bills', 'purchaseorders', 'workorders', 
        'transferorders', 'packages', 'shipments', 'putaways', 'salesreturns', 
        'purchasereceives', 'products', 'items', 'customers', 'vendors', 'expenses',
        'machines', 'routings', 'moveorders', 'deliverychallans', 'creditnotes',
        'paymentsmade', 'vendorcredits', 'inventoryadjustments', 'projects',
        'timeentries', 'warehouses'
      ];
      for (const colName of collections) {
        if (mongoose.isValidObjectId(documentId)) {
          doc = await mongoose.connection.collection(colName).findOne({
            _id: new mongoose.Types.ObjectId(documentId),
            ...orgCondition
          });
        }
        if (!doc) {
          doc = await mongoose.connection.collection(colName).findOne({ 
            $and: [
              {
                $or: [
                  ...(mongoose.isValidObjectId(documentId) ? [{ _id: new mongoose.Types.ObjectId(documentId) }] : []),
                  { _id: documentId as any }, 
                  { id: documentId },
                  { quoteNumber: documentId },
                  { paymentNumber: documentId },
                  { invoiceNumber: documentId },
                  { orderNumber: documentId },
                  { salesOrderNumber: documentId },
                  { billNumber: documentId },
                  { poNumber: documentId },
                  { purchaseOrderNumber: documentId },
                  { workOrderNumber: documentId },
                  { packageNumber: documentId },
                  { shipmentNumber: documentId },
                  { challanNumber: documentId },
                  { deliveryChallanNumber: documentId },
                  { creditNoteNumber: documentId },
                  { expenseNumber: documentId },
                  { profileName: documentId },
                  { transferNumber: documentId },
                  { adjustmentNumber: documentId },
                  { receiveNumber: documentId },
                  { returnNumber: documentId },
                  { sku: documentId },
                  { code: documentId },
                  { itemName: documentId },
                  { name: documentId }
                ] 
              },
              orgCondition
            ]
          } as any);
        }
        // Fallback only if doc is unassigned or belongs to this org, NEVER from another tenant
        if (!doc && mongoose.isValidObjectId(documentId)) {
          const rawDoc = await mongoose.connection.collection(colName).findOne({ _id: new mongoose.Types.ObjectId(documentId) });
          if (rawDoc) {
            const rawDocOrg = String(rawDoc.orgId || rawDoc.companyId || '');
            if (!rawDocOrg || rawDocOrg === orgId || rawDocOrg === orgObjId?.toString()) {
              doc = rawDoc;
            }
          }
        }
        if (doc) break;
      }
    } catch (e) {}

    const canApprove = request ? ApprovalWorkflowService.canUserApprove(request as any, user, userRole) : (user?.role === 'Admin' || user?.isAdmin);

    const docNumber = request?.documentNumber 
      || doc?.quoteNumber 
      || doc?.paymentNumber 
      || doc?.invoiceNumber 
      || doc?.salesOrderNumber
      || doc?.orderNumber 
      || doc?.billNumber 
      || doc?.poNumber 
      || doc?.purchaseOrderNumber
      || doc?.workOrderNumber 
      || doc?.packageNumber 
      || doc?.shipmentNumber 
      || doc?.challanNumber 
      || doc?.deliveryChallanNumber 
      || doc?.creditNoteNumber 
      || doc?.expenseNumber 
      || doc?.profileName 
      || doc?.transferNumber 
      || doc?.adjustmentNumber 
      || doc?.receiveNumber
      || doc?.returnNumber
      || doc?.sku 
      || doc?.name 
      || doc?.itemName
      || doc?.displayName 
      || documentId
      || 'DOC-REF';

    const status = request?.status || doc?.approvalStatus || doc?.status || 'Approved';

    // If request already has a recorded dynamic timeline, return it directly
    if (request && request.timeline && request.timeline.length > 0) {
      return res.status(200).json({
        success: true,
        data: {
          documentId,
          module,
          documentNumber: docNumber,
          status,
          canApprove,
          timeline: request.timeline
        }
      });
    }

    // Do not fabricate synthetic timestamps/actors when no real approval audit history exists
    return res.status(200).json({
      success: true,
      data: {
        documentId,
        module,
        documentNumber: docNumber,
        status,
        canApprove,
        timeline: []
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/approvals/submit
 * Submit a document for approval
 */
export const submitForApproval = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, roleId } = await resolveAuthContext(req);
    if (!orgId) return res.status(400).json({ success: false, message: 'Missing orgId' });

    const { module, documentId } = req.body || {};
    const supported = SUPPORTED_APPROVAL_MODULES.find(entry => entry.id === module);
    if (!supported || !mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({ success: false, message: 'A supported module and documentId are required' });
    }

    // Saving a document creates its first request. This endpoint only sends a rejected document back for
    // review, so an already posted document can never be queued and posted a second time.
    const actor = await getWorkspaceActor(req, String(orgId));
    const previous = await ApprovalRequest.findOne({ orgId, module, entityId: String(documentId) }).lean();
    if (!actor || !previous) return res.status(404).json({ success: false, message: 'Approval request not found' });
    if (previous.status !== 'Rejected') return res.status(409).json({ success: false, message: 'Only a rejected document can be re-submitted' });
    if (!actor.isAdmin && String(previous.requestedBy) !== actor.id) {
      return res.status(403).json({ success: false, message: 'Only the original requester or an administrator can re-submit this document' });
    }
    const document: any = await mongoose.model(supported.model).findOne({ _id: documentId, orgId }).lean()
      || (module === 'payments_made' ? await VendorAdvance.findOne({ _id: documentId, orgId }).lean() : null);
    if (!document) return res.status(404).json({ success: false, message: 'Document not found' });

    const request = await ApprovalWorkflowService.submitForApproval({
      orgId,
      module,
      documentId,
      documentNumber: previous.documentNumber,
      amount: Number(document.total ?? document.amount ?? previous.amount ?? 0),
      customerOrVendorName: previous.customerOrVendorName,
      requestedBy: user._id?.toString() || user.id || 'system',
      requestedByName: user.displayName || user.name || user.email || 'Subordinate User',
      creatorRoleId: roleId
    });

    res.status(200).json({ success: true, data: request, message: 'Document submitted for approval' });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/approvals/approve
 * Approve a transaction (executes stock deduction/addition & double-entry posting)
 */
export const approveTransaction = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userRole } = await resolveAuthContext(req);
    if (!orgId) return res.status(400).json({ success: false, message: 'Missing orgId' });

    const { module, documentId, comments } = req.body;
    if (!module || !documentId) {
      return res.status(400).json({ success: false, message: 'Module and documentId are required' });
    }

    const request = await ApprovalWorkflowService.approveTransaction({
      orgId,
      module,
      documentId,
      approverUser: user,
      approverRole: userRole,
      comments
    });

    res.status(200).json({ success: true, data: request, message: 'Transaction approved successfully' });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Approval failed' });
  }
};

/**
 * POST /api/v1/approvals/reject
 * Reject a transaction with reason
 */
export const rejectTransaction = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgId, user, userRole } = await resolveAuthContext(req);
    if (!orgId) return res.status(400).json({ success: false, message: 'Missing orgId' });

    const { module, documentId, reason } = req.body;
    if (!module || !documentId) {
      return res.status(400).json({ success: false, message: 'Module and documentId are required' });
    }
    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'Rejection reason is required' });
    }

    const request = await ApprovalWorkflowService.rejectTransaction({
      orgId,
      module,
      documentId,
      approverUser: user,
      approverRole: userRole,
      reason: reason.trim()
    });

    res.status(200).json({ success: true, data: request, message: 'Transaction rejected successfully' });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Rejection failed' });
  }
};
