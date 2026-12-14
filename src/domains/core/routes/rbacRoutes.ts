import express from 'express';
import { getRoles, getRoleById, createRole, updateRole, deleteRole } from '../controllers/roleController';
import { inviteUser, getOrganizationUsers, updateUserRole, removeUserFromOrg, assignEmployeeRole } from '../controllers/userManagementController';
import { requirePermission } from '../middlewares/permissionMiddleware';

const router = express.Router();

// Role Routes
// Require Admin to manage roles/users for now, or specific permissions like 'settings.roles.manage'
router.get('/roles', requirePermission('settings', 'roles', 'view'), getRoles);
router.get('/roles/:id', requirePermission('settings', 'roles', 'view'), getRoleById);
router.post('/roles', requirePermission('settings', 'roles', 'create'), createRole);
router.put('/roles/:id', requirePermission('settings', 'roles', 'edit'), updateRole);
router.delete('/roles/:id', requirePermission('settings', 'roles', 'delete'), deleteRole);

// User Management Routes
router.get('/users', requirePermission('settings', 'users', 'view'), getOrganizationUsers);
router.post('/users/invite', requirePermission('settings', 'users', 'create'), inviteUser);
router.patch('/users/:id/books-role', requirePermission('settings', 'users', 'edit'), assignEmployeeRole);
router.put('/users/:id', requirePermission('settings', 'users', 'edit'), updateUserRole);
router.delete('/users/:id', requirePermission('settings', 'users', 'delete'), removeUserFromOrg);

export default router;
