import { Router } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import * as brandController from '../controllers/brand.controller';
import { verifyToken, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createBrandSchema,
  listBrandsSchema,
  updateBrandSchema,
} from '../validators/brand.validator';

const router = Router();

router.get('/', validate(listBrandsSchema), brandController.getAllBrands);
router.get('/:brandId', brandController.getOneBrand);
router.post(
  '/',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(createBrandSchema),
  brandController.createBrand,
);
router.put(
  '/:brandId',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(updateBrandSchema),
  brandController.updateBrand,
);
router.patch(
  '/:brandId',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(updateBrandSchema),
  brandController.updateBrand,
);
router.post(
  '/:brandId/archive',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  brandController.archiveBrand,
);
router.post(
  '/:brandId/restore',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  brandController.restoreBrand,
);

export default router;
