import express from 'express';
import { getRoles, getRoleById, createRole, updateRole, deleteRole } from '../controllers/roleController';
import { inviteUser, getOrganizationUsers, removeUserFromOrg, assignEmployeeRole, getAccessHistory } from '../controllers/userManagementController';
import { requireWorkspaceAdmin } from '../middlewares/permissionMiddleware';

const router = express.Router();

// Role Routes
// Users, roles and permissions are managed by workspace administrators only.
router.use(requireWorkspaceAdmin);
router.get('/roles', getRoles);
router.get('/roles/:id', getRoleById);
router.post('/roles', createRole);
router.put('/roles/:id', updateRole);
router.delete('/roles/:id', deleteRole);

// User Management Routes
router.get('/users', getOrganizationUsers);
router.get('/history', getAccessHistory);
router.post('/users/invite', inviteUser);
router.patch('/users/:id/books-role', assignEmployeeRole);
router.delete('/users/:id', removeUserFromOrg);

export default router;
