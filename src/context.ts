import { AsyncLocalStorage } from 'async_hooks';

export const requestContext = new AsyncLocalStorage<{ 
  userId?: string; 
  orgId?: string;
  roleId?: string;
  isAdmin?: boolean;
  permissions?: Record<string, any>;
  childUserIds?: string[];
  /** Set when a plan limit refused a save, so the response says so whatever the controller does with the error. */
  planLimit?: { message: string; code: string };
}>();
