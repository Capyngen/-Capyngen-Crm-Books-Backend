import type { Request } from 'express';
import type { ClientSession } from 'mongoose';
import AuditLog from '../../books/models/AuditLog';
import { requestContext } from '../../../context';

/** Keeps who changed which user or role, with the values before and after. Passwords are never passed here. */
export async function recordAccessChange(req: Request, module: 'User' | 'Role', action: 'Create' | 'Update' | 'Delete', recordId: unknown,
  oldValues?: Record<string, unknown>, newValues?: Record<string, unknown>, session?: ClientSession) {
  const orgId = requestContext.getStore()?.orgId;
  const userId = String((req as any).user?._id || '');
  await AuditLog.create([{ orgId, userId, module: 'Access:' + module, action, recordId, oldValues, newValues }], { session });
}
