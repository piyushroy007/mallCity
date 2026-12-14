import { Router } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import * as categoryController from '../controllers/category.controller';
import { verifyToken, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  categoryParamSchema,
  createCategorySchema,
  listCategoriesSchema,
  retireCategorySchema,
  updateCategorySchema,
} from '../validators/category.validator';

const router = Router();

router.get('/', validate(listCategoriesSchema), categoryController.getAllCategories);
router.get('/:categoryId', validate(categoryParamSchema), categoryController.getOneCategory);
router.post(
  '/',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(createCategorySchema),
  categoryController.createCategory,
);
router.put(
  '/:categoryId',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(updateCategorySchema),
  categoryController.updateCategory,
);
router.patch(
  '/:categoryId',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(updateCategorySchema),
  categoryController.updateCategory,
);
router.post(
  '/:categoryId/archive',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(retireCategorySchema),
  categoryController.retireCategory,
);
router.post(
  '/:categoryId/restore',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(categoryParamSchema),
  categoryController.restoreCategory,
);

export default router;
