import { Router } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import { requireRole, verifyToken } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  getAdminDashboardSummary,
  getOperationalMetrics,
  getVerificationReport,
  verifyEntityRecord,
} from '../controllers/admin-ops.controller';
import {
  verificationReportSchema,
  verifyEntitySchema,
} from '../validators/admin-ops.validator';

const router = Router();

router.get(
  '/dashboard-summary',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  getAdminDashboardSummary,
);

router.get(
  '/verification-report',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(verificationReportSchema),
  getVerificationReport,
);

router.get(
  '/metrics',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  getOperationalMetrics,
);

router.post(
  '/verify/:entityType/:entityId',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(verifyEntitySchema),
  verifyEntityRecord,
);

export default router;
