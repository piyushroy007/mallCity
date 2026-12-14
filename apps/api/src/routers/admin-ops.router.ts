import { Router } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import { requireRole, verifyToken } from '../middlewares/auth.middleware';
import { getAdminDashboardSummary } from '../controllers/admin-ops.controller';

const router = Router();

router.get(
  '/dashboard-summary',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  getAdminDashboardSummary,
);

export default router;
