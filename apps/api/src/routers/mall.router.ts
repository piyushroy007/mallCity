import { Router } from 'express';
import * as mallController from '../controllers/mall.controller';
import { upload } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import { createMallSchema } from '../validators/mall.validator';
import { verifyToken, requireRole } from '../middlewares/auth.middleware';
import { USER_ROLES } from '@mallcity/shared';

const router = Router();

router.get('/', mallController.getAllMalls);
router.post(
  '/',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  upload.single('mallImg'),
  validate(createMallSchema),
  mallController.createMall,
);

export default router;
