import express from 'express';
import { getAuditLogs } from '../controllers/auditLogController';

const router = express.Router();

router.get('/', getAuditLogs);

export default router;
