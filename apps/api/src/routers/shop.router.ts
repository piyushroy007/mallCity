import { Router } from 'express';
import * as shopController from '../controllers/shop.controller';
import { upload } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createShopSchema,
  getShopDetailSchema,
  listShopsSchema,
  shopParamSchema,
  updateShopSchema,
} from '../validators/shop.validator';
import { verifyToken, requireRole } from '../middlewares/auth.middleware';
import { USER_ROLES } from '@mallcity/shared';

const router = Router();

router.get('/', validate(listShopsSchema), shopController.getAllShops);
router.get('/:shopId', validate(getShopDetailSchema), shopController.getOneShop);
router.post(
  '/',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  upload.single('shopImg'),
  validate(createShopSchema),
  shopController.createShop,
);
router.put(
  '/:shopId',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  upload.single('shopImg'),
  validate(updateShopSchema),
  shopController.updateShop,
);
router.patch(
  '/:shopId',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  upload.single('shopImg'),
  validate(updateShopSchema),
  shopController.updateShop,
);
router.post(
  '/:shopId/archive',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(shopParamSchema),
  shopController.archiveShop,
);
router.post(
  '/:shopId/restore',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(shopParamSchema),
  shopController.restoreShop,
);

export default router;
