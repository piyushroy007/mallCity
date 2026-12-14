import { Router } from 'express';
import * as mallController from '../controllers/mall.controller';
import * as shopController from '../controllers/shop.controller';
import { upload } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createMallSchema,
  getMallOverviewSchema,
  listMallsSchema,
  mallParamSchema,
  updateMallSchema,
} from '../validators/mall.validator';
import { listShopsSchema } from '../validators/shop.validator';
import { verifyToken, requireRole } from '../middlewares/auth.middleware';
import { USER_ROLES } from '@mallcity/shared';

const router = Router();

router.get('/', validate(listMallsSchema), mallController.getAllMalls);
router.get('/:mallId/shops', validate(listShopsSchema), shopController.getAllShops);
router.get('/:mallId', validate(getMallOverviewSchema), mallController.getOneMall);
router.post(
  '/',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  upload.single('mallImg'),
  validate(createMallSchema),
  mallController.createMall,
);
router.put(
  '/:mallId',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  upload.single('mallImg'),
  validate(updateMallSchema),
  mallController.updateMall,
);
router.patch(
  '/:mallId',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  upload.single('mallImg'),
  validate(updateMallSchema),
  mallController.updateMall,
);
router.post(
  '/:mallId/archive',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(mallParamSchema),
  mallController.archiveMall,
);
router.post(
  '/:mallId/restore',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(mallParamSchema),
  mallController.restoreMall,
);

export default router;
