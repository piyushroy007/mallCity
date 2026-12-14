import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import {
  createCategoryRecord,
  findCategoryByIdentifier,
  listCategories,
  restoreCategoryRecord,
  retireCategoryRecord,
  updateCategoryRecord,
} from '../services/category.service';

export const getAllCategories = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { q, parentId, includeInactive, tree } = req.query;
  const result = await listCategories({
    q: typeof q === 'string' ? q : undefined,
    parentId: typeof parentId === 'string' ? parentId : undefined,
    includeInactive:
      typeof includeInactive === 'boolean' || typeof includeInactive === 'string'
        ? includeInactive
        : undefined,
    tree: typeof tree === 'boolean' || typeof tree === 'string' ? tree : undefined,
  });
  res.status(httpStatus.OK).json(result);
});

export const getOneCategory = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const category = await findCategoryByIdentifier(req.params.categoryId);
  res.status(httpStatus.OK).json(category);
});

export const createCategory = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const created = await createCategoryRecord(req.body);
  logger.info(`Category created: ${created.name} (${created.slug})`);
  res.status(httpStatus.CREATED).json({
    msg: 'Category Added',
    name: created.name,
    data: created,
  });
});

export const updateCategory = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const updated = await updateCategoryRecord(req.params.categoryId, req.body);
  logger.info(`Category updated: ${updated.name} (${updated.slug})`);
  res.status(httpStatus.OK).json({
    msg: 'Category Updated',
    data: updated,
  });
});

export const retireCategory = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const result = await retireCategoryRecord(
    req.params.categoryId,
    req.body?.reassignToCategoryId,
  );
  logger.info(
    `Category retired: ${result.category.name}; reassigned ${result.reassignedChildren} children and ${result.reassignedShops} shops`,
  );
  res.status(httpStatus.OK).json({
    msg: 'Category Retired',
    data: result.category,
    reassignedChildren: result.reassignedChildren,
    reassignedShops: result.reassignedShops,
  });
});

export const restoreCategory = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const restored = await restoreCategoryRecord(req.params.categoryId);
  logger.info(`Category restored: ${restored.name}`);
  res.status(httpStatus.OK).json({
    msg: 'Category Restored',
    data: restored,
  });
});
