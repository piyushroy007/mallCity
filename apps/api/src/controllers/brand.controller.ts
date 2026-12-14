import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import {
  archiveBrandRecord,
  createBrandRecord,
  findBrandByIdentifier,
  listBrandBranchesInCity,
  listBrands,
  restoreBrandRecord,
  updateBrandRecord,
} from '../services/brand.service';

export const getAllBrands = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { q, includeInactive } = req.query;
  const brands = await listBrands({
    q: typeof q === 'string' ? q : undefined,
    includeInactive:
      typeof includeInactive === 'boolean' || typeof includeInactive === 'string'
        ? includeInactive
        : undefined,
  });
  res.status(httpStatus.OK).json(brands);
});

export const getOneBrand = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const brand = await findBrandByIdentifier(req.params.brandId);
  res.status(httpStatus.OK).json(brand);
});

export const getCityBrandBranches = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const result = await listBrandBranchesInCity(req.params.cityId, req.params.brandSlug);
  res.status(httpStatus.OK).json(result);
});

export const createBrand = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const created = await createBrandRecord(req.body);
  logger.info(`Brand created: ${created.name} (${created.slug})`);
  res.status(httpStatus.CREATED).json({
    msg: 'Brand Added',
    name: created.name,
    data: created,
  });
});

export const updateBrand = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const updated = await updateBrandRecord(req.params.brandId, req.body);
  logger.info(`Brand updated: ${updated.name} (${updated.slug})`);
  res.status(httpStatus.OK).json({
    msg: 'Brand Updated',
    data: updated,
  });
});

export const archiveBrand = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const archived = await archiveBrandRecord(req.params.brandId);
  logger.info(`Brand archived: ${archived.name}`);
  res.status(httpStatus.OK).json({
    msg: 'Brand Archived',
    data: archived,
  });
});

export const restoreBrand = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const restored = await restoreBrandRecord(req.params.brandId);
  logger.info(`Brand restored: ${restored.name}`);
  res.status(httpStatus.OK).json({
    msg: 'Brand Restored',
    data: restored,
  });
});
