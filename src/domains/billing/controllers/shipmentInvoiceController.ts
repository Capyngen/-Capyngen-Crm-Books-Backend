import type { Request, Response, NextFunction } from 'express';
import { getWorkspaceActor } from '../../../core/services/workspaceActor';
import { ApprovalWorkflowService } from '../../../core/services/ApprovalWorkflowService';
import { resolveStrictOrgId } from '../../../core/utils/tenantFilter';
import { getShipmentInvoicePreview, issueShipmentInvoice, shipmentBillingError, shipmentInvoiceVersion, voidShipmentInvoice } from '../services/ShipmentInvoiceService';
import { CurrencyService } from '../../books/services/currencyService';

export async function billingInvoicePermissions(req: Request, orgId: string) {
  const actor = await getWorkspaceActor(req, orgId);
  const permissions = actor?.permissions.billing?.sales?.invoices;
  return {
    actor,
    canView: Boolean(actor?.isAdmin || permissions?.view || permissions?.create),
    canCreate: Boolean(actor?.isAdmin || permissions?.create),
    canVoid: Boolean(actor?.isAdmin || permissions?.approve || permissions?.delete)
  };
}

async function shipmentAccess(req: Request) {
  const orgId = resolveStrictOrgId(req);
  if (!orgId) throw shipmentBillingError('An authenticated workspace is required.', 401);
  const access = await billingInvoicePermissions(req, orgId);
  if (!access.actor) throw shipmentBillingError('An authenticated workspace is required.', 401);
  if (!access.canView) throw shipmentBillingError('Billing Invoices permission is required.', 403);
  return { orgId, ...access, actor: access.actor };
}

function previewVersion(preview: Awaited<ReturnType<typeof getShipmentInvoicePreview>>) {
  return shipmentInvoiceVersion({ ...preview, customer: preview.order.customer });
}

export async function previewShipmentInvoice(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId, canCreate } = await shipmentAccess(req);
    const fullPreview = await getShipmentInvoicePreview(orgId, String(req.params.id));
    const { order, existing, ...preview } = fullPreview;
    res.json({ success: true, data: { ...preview, salesOrderNumber: order.salesOrderNumber, canCreate,
      customerId: String(order.customer), currency: await CurrencyService.getBaseCurrency(orgId), date: new Date().toISOString().slice(0, 10),
      version: previewVersion(fullPreview), existing: existing && { id: existing._id, number: existing.invoiceNumber, status: existing.status } } });
  } catch (error) { next(error); }
}

export async function createShipmentInvoice(req: Request, res: Response, next: NextFunction) {
  try {
    const { orgId, actor, canCreate } = await shipmentAccess(req);
    if (!canCreate) throw shipmentBillingError('Billing Invoices create permission is required.', 403);
    const result = await issueShipmentInvoice(orgId, String(req.params.id), actor.id, async preview => {
      if (req.body?.version !== previewVersion(preview)) throw shipmentBillingError('The eligible items or totals changed. Refresh and review the invoice preview.');
      const { userRole, roleId } = await ApprovalWorkflowService.resolveUserContext(req);
      const approval = await ApprovalWorkflowService.evaluateApprovalNeed(orgId, 'invoices', preview.total,
        { ...(req as any).user, isAdmin: actor.isAdmin }, userRole);
      return { requiresApproval: approval.requiresApproval, creatorRoleId: roleId, requestedByName: actor.name };
    }, req.body?.sourceTaxInput);
    res.status(result.created ? 201 : 200).json({ success: true, data: {
      id: result.invoice._id, number: result.invoice.invoiceNumber, status: result.invoice.status
    } });
  } catch (error) { next(error); }
}

export async function reverseShipmentInvoice(req: Request, res: Response, next: NextFunction) {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId || !(await billingInvoicePermissions(req, orgId)).canVoid) {
      throw shipmentBillingError('Billing Invoices approval or delete permission is required.', 403);
    }
    const invoice = await voidShipmentInvoice(orgId, String(req.params.id));
    res.json({ success: true, data: invoice });
  } catch (error) { next(error); }
}
