import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { parseDateQueryParam } from '../utils/queryParams';
import { logger } from '../configs/logger';
import {
  persistUploadedImage,
  rollbackUploadedImage,
  StoredObjectResult,
} from '../services/storage.service';
import {
  buildRequestChangeSummary,
  deriveEntityUpdateAction,
  recordAuditLog,
} from '../services/audit-log.service';
import {
  resolveCityReference,
  updateMallAndSyncChildren,
} from '../services/catalog-relationship.service';
import {
  archiveMallRecord,
  createMallRecord,
  getMallOverview,
  listMalls,
  listMallsPaged,
  MallListQuery,
  restoreMallRecord,
} from '../services/mall.service';

function extractMallListQuery(req: Request, cityIdOverride?: string): MallListQuery {
  const { city, cityId, cityCode, q, status, sort, openNow, at, includeUnpublished } = req.query;
  return {
    city: typeof city === 'string' ? city : undefined,
    cityId: cityIdOverride ?? (typeof cityId === 'string' ? cityId : undefined),
    cityCode: typeof cityCode === 'string' ? cityCode : undefined,
    q: typeof q === 'string' ? q : undefined,
    status: typeof status === 'string' ? status : undefined,
    sort: sort === 'stores' ? 'stores' : sort === 'name' ? 'name' : undefined,
    openNow:
      typeof openNow === 'boolean' || typeof openNow === 'string'
        ? openNow
        : undefined,
    at: parseDateQueryParam(at),
    includeUnpublished:
      typeof includeUnpublished === 'boolean' || typeof includeUnpublished === 'string'
        ? includeUnpublished
        : undefined,
  };
}

export const getAllMalls = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const filterQuery = extractMallListQuery(req);
  const { page, limit } = req.query;

  if (page !== undefined || limit !== undefined) {
    const paged = await listMallsPaged({
      ...filterQuery,
      ...(page !== undefined ? { page: Number(page) } : {}),
      ...(limit !== undefined ? { limit: Number(limit) } : {}),
    });
    logger.info(
      `Fetched page ${paged.meta.page}/${paged.meta.totalPages} (${paged.items.length} of ${paged.meta.total} malls)`,
    );
    res.status(httpStatus.OK).json(paged);
    return;
  }

  const malls = await listMalls(filterQuery);
  logger.info(`Fetched ${malls.length} malls`);
  res.status(httpStatus.OK).json(malls);
});

export const getMallsByCity = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const param = req.params.cityId;
  const cityDoc =
    /^[0-9a-fA-F]{24}$/.test(param)
      ? await resolveCityReference({ cityId: param })
      : !Number.isNaN(Number(param))
        ? await resolveCityReference({ cityCode: Number(param) })
        : await resolveCityReference({ city: param });

  const filterQuery = extractMallListQuery(req, cityDoc.id);
  const { page, limit } = req.query;

  if (page !== undefined || limit !== undefined) {
    const paged = await listMallsPaged({
      ...filterQuery,
      ...(page !== undefined ? { page: Number(page) } : {}),
      ...(limit !== undefined ? { limit: Number(limit) } : {}),
    });
    res.status(httpStatus.OK).json(paged);
    return;
  }

  const malls = await listMalls(filterQuery);
  res.status(httpStatus.OK).json(malls);
});

export const getOneMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { cityId, city, cityCode, at, includeUnpublished } = req.query;
  const overview = await getMallOverview(req.params.mallId, {
    cityId: typeof cityId === 'string' ? cityId : undefined,
    city: typeof city === 'string' ? city : undefined,
    cityCode: typeof cityCode === 'string' ? cityCode : undefined,
    at: parseDateQueryParam(at),
    includeUnpublished:
      typeof includeUnpublished === 'boolean' || typeof includeUnpublished === 'string'
        ? includeUnpublished
        : undefined,
  });
  res.status(httpStatus.OK).json(overview);
});

export const createMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  let uploadedMedia: StoredObjectResult | null = null;
  try {
    const mallInput = { ...req.body };
    if (req.file) {
      uploadedMedia = await persistUploadedImage(req.file, 'mall');
      mallInput.mallImg = uploadedMedia.url;
    }

    const newMall = await createMallRecord(mallInput);
    logger.info(`Mall created: ${newMall.name} in ${newMall.city} (${newMall.cityId?.toString()})`);
    await recordAuditLog({
      entityType: 'Mall',
      entityId: String(newMall.id || newMall._id),
      entityName: newMall.name,
      action: 'CREATE',
      actor: req.user,
      summary: `Created mall ${newMall.name} in ${newMall.city}`,
      changes: buildRequestChangeSummary(mallInput as Record<string, unknown>),
    });

    res.status(httpStatus.CREATED).json({
      msg: 'Mall Added',
      name: newMall.name,
      data: newMall,
    });
  } catch (err) {
    await rollbackUploadedImage(uploadedMedia);
    throw err;
  }
});

export const updateMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  let uploadedMedia: StoredObjectResult | null = null;
  try {
    const updateInput = { ...req.body };
    if (req.file) {
      uploadedMedia = await persistUploadedImage(req.file, 'mall');
      updateInput.mallImg = uploadedMedia.url;
    }

    const { mall: updatedMall, syncedShopsCount } = await updateMallAndSyncChildren(
      req.params.mallId,
      updateInput,
    );
    logger.info(`Mall updated: ${updatedMall.name} (${updatedMall.id}); synced ${syncedShopsCount} shops`);
    const action = deriveEntityUpdateAction(updateInput as Record<string, unknown>, 'Mall');
    await recordAuditLog({
      entityType: 'Mall',
      entityId: String(updatedMall.id || updatedMall._id),
      entityName: updatedMall.name,
      action,
      actor: req.user,
      summary: `${action} mall ${updatedMall.name} (synced ${syncedShopsCount} shops)`,
      changes: buildRequestChangeSummary(updateInput as Record<string, unknown>),
    });

    res.status(httpStatus.OK).json({
      msg: 'Mall Updated',
      data: updatedMall,
    });
  } catch (err) {
    await rollbackUploadedImage(uploadedMedia);
    throw err;
  }
});

export const archiveMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const archived = await archiveMallRecord(req.params.mallId);
  logger.info(`Mall archived: ${archived.name} (${archived.id})`);
  await recordAuditLog({
    entityType: 'Mall',
    entityId: String(archived.id || archived._id),
    entityName: archived.name,
    action: 'ARCHIVE',
    actor: req.user,
    summary: `Archived mall ${archived.name}`,
  });
  res.status(httpStatus.OK).json({
    msg: 'Mall Archived',
    data: archived,
  });
});

export const restoreMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const restored = await restoreMallRecord(req.params.mallId);
  logger.info(`Mall restored: ${restored.name} (${restored.id})`);
  await recordAuditLog({
    entityType: 'Mall',
    entityId: String(restored.id || restored._id),
    entityName: restored.name,
    action: 'RESTORE',
    actor: req.user,
    summary: `Restored mall ${restored.name} (${restored.status})`,
  });
  res.status(httpStatus.OK).json({
    msg: 'Mall Restored',
    data: restored,
  });
});
