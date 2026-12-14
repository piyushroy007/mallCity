import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import { buildRequestChangeSummary, recordAuditLog } from '../services/audit-log.service';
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
  await recordAuditLog({
    entityType: 'Brand',
    entityId: String(created.id || created._id),
    entityName: created.name,
    action: 'CREATE',
    actor: req.user,
    summary: `Created brand ${created.name}`,
    changes: buildRequestChangeSummary(req.body as Record<string, unknown>),
  });
  res.status(httpStatus.CREATED).json({
    msg: 'Brand Added',
    name: created.name,
    data: created,
  });
});

export const updateBrand = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const updated = await updateBrandRecord(req.params.brandId, req.body);
  logger.info(`Brand updated: ${updated.name} (${updated.slug})`);
  await recordAuditLog({
    entityType: 'Brand',
    entityId: String(updated.id || updated._id),
    entityName: updated.name,
    action: 'UPDATE',
    actor: req.user,
    summary: `Updated brand ${updated.name}`,
    changes: buildRequestChangeSummary(req.body as Record<string, unknown>),
  });
  res.status(httpStatus.OK).json({
    msg: 'Brand Updated',
    data: updated,
  });
});

export const archiveBrand = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const archived = await archiveBrandRecord(req.params.brandId);
  logger.info(`Brand archived: ${archived.name}`);
  await recordAuditLog({
    entityType: 'Brand',
    entityId: String(archived.id || archived._id),
    entityName: archived.name,
    action: 'ARCHIVE',
    actor: req.user,
    summary: `Archived brand ${archived.name}`,
  });
  res.status(httpStatus.OK).json({
    msg: 'Brand Archived',
    data: archived,
  });
});

export const restoreBrand = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const restored = await restoreBrandRecord(req.params.brandId);
  logger.info(`Brand restored: ${restored.name}`);
  await recordAuditLog({
    entityType: 'Brand',
    entityId: String(restored.id || restored._id),
    entityName: restored.name,
    action: 'RESTORE',
    actor: req.user,
    summary: `Restored brand ${restored.name}`,
  });
  res.status(httpStatus.OK).json({
    msg: 'Brand Restored',
    data: restored,
  });
});
