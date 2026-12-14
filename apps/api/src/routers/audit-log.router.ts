import { Router } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import { requireRole, verifyToken } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { getAuditLogs } from '../controllers/audit-log.controller';
import { listAuditLogsSchema } from '../validators/audit-log.validator';

const router = Router();

router.get(
  '/',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(listAuditLogsSchema),
  getAuditLogs,
);

export default router;
