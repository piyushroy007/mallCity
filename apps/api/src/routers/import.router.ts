import { Router } from 'express';
import { USER_ROLES } from '@mallcity/shared';
import { requireRole, verifyToken } from '../middlewares/auth.middleware';
import { uploadSpreadsheet } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  commitMallImport,
  downloadMallImportTemplate,
  previewMallImport,
} from '../controllers/import.controller';
import { importTemplateSchema, importUploadSchema } from '../validators/import.validator';

const router = Router();

router.get(
  '/malls/:mallId/template',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validate(importTemplateSchema),
  downloadMallImportTemplate,
);

router.post(
  '/malls/:mallId/preview',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  uploadSpreadsheet.single('file'),
  validate(importUploadSchema),
  previewMallImport,
);

router.post(
  '/malls/:mallId/commit',
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  uploadSpreadsheet.single('file'),
  validate(importUploadSchema),
  commitMallImport,
);

export default router;
