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
  recordAuditLog,
} from '../services/audit-log.service';
import {
  archiveShopRecord,
  createShopRecord,
  getShopDetail,
  listShops,
  listShopsPaged,
  restoreShopRecord,
  updateShopWithDiff,
} from '../services/shop.service';

function parseQueryList(value: unknown): string | string[] | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string');
  }
  return undefined;
}

export const getAllShops = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const {
    mallId,
    mallName,
    floor,
    floorNo,
    category,
    shopType,
    audience,
    cuisine,
    status,
    q,
    city,
    cityId,
    brandId,
    openNow,
    at,
    includeUnpublished,
    page,
    limit,
  } = req.query;

  const filterQuery = {
    mallId: typeof mallId === 'string' ? mallId : req.params.mallId,
    mallName: typeof mallName === 'string' ? mallName : undefined,
    cityId: typeof cityId === 'string' ? cityId : undefined,
    city: typeof city === 'string' ? city : undefined,
    brandId: typeof brandId === 'string' ? brandId : undefined,
    floor: parseQueryList(floor),
    floorNo: parseQueryList(floorNo),
    category: parseQueryList(category),
    shopType: parseQueryList(shopType),
    audience: parseQueryList(audience),
    cuisine: parseQueryList(cuisine),
    status: typeof status === 'string' ? status : undefined,
    q: typeof q === 'string' ? q : undefined,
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

  if (page !== undefined || limit !== undefined) {
    const paged = await listShopsPaged({
      ...filterQuery,
      ...(page !== undefined ? { page: Number(page) } : {}),
      ...(limit !== undefined ? { limit: Number(limit) } : {}),
    });
    logger.info(
      `Fetched page ${paged.meta.page}/${paged.meta.totalPages} (${paged.items.length} of ${paged.meta.total} shops)`,
    );
    res.status(httpStatus.OK).json(paged);
    return;
  }

  const shops = await listShops(filterQuery);
  logger.info(`Fetched ${shops.length} shops`);
  res.status(httpStatus.OK).json(shops);
});

export const getOneShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { mallId, at, includeUnpublished } = req.query;
  const detail = await getShopDetail(req.params.shopId, {
    mallId: typeof mallId === 'string' ? mallId : undefined,
    at: parseDateQueryParam(at),
    includeUnpublished:
      typeof includeUnpublished === 'boolean' || typeof includeUnpublished === 'string'
        ? includeUnpublished
        : undefined,
  });
  res.status(httpStatus.OK).json(detail);
});

export const createShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  let uploadedMedia: StoredObjectResult | null = null;
  try {
    const shopInput = { ...req.body };
    if (req.file) {
      uploadedMedia = await persistUploadedImage(req.file, 'shop');
      shopInput.shopImg = uploadedMedia.url;
    }

    const newShop = await createShopRecord(shopInput);
    logger.info(`Shop created: ${newShop.name} in ${newShop.mallName} (${newShop.mallId?.toString()})`);
    await recordAuditLog({
      entityType: 'Shop',
      entityId: String(newShop.id || newShop._id),
      entityName: newShop.name,
      action: 'CREATE',
      actor: req.user,
      summary: `Created outlet ${newShop.name} in ${newShop.mallName}`,
      changes: buildRequestChangeSummary(shopInput as Record<string, unknown>),
    });

    res.status(httpStatus.CREATED).json({
      msg: 'Shop Added',
      name: newShop.name,
      data: newShop,
    });
  } catch (err) {
    await rollbackUploadedImage(uploadedMedia);
    throw err;
  }
});

export const updateShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  let uploadedMedia: StoredObjectResult | null = null;
  try {
    const updateInput = { ...req.body };
    if (req.file) {
      uploadedMedia = await persistUploadedImage(req.file, 'shop');
      updateInput.shopImg = uploadedMedia.url;
    }

    const { shop: updatedShop, derivedAction } = await updateShopWithDiff(
      req.params.shopId,
      updateInput,
    );
    logger.info(`Shop updated: ${updatedShop.name} (${updatedShop.id})`);
    await recordAuditLog({
      entityType: 'Shop',
      entityId: String(updatedShop.id || updatedShop._id),
      entityName: updatedShop.name,
      action: derivedAction,
      actor: req.user,
      summary: `${derivedAction} outlet ${updatedShop.name} in ${updatedShop.mallName}`,
      changes: buildRequestChangeSummary(updateInput as Record<string, unknown>),
    });

    res.status(httpStatus.OK).json({
      msg: 'Shop Updated',
      data: updatedShop,
    });
  } catch (err) {
    await rollbackUploadedImage(uploadedMedia);
    throw err;
  }
});

export const archiveShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const archived = await archiveShopRecord(req.params.shopId);
  logger.info(`Shop archived: ${archived.name} (${archived.id})`);
  await recordAuditLog({
    entityType: 'Shop',
    entityId: String(archived.id || archived._id),
    entityName: archived.name,
    action: 'ARCHIVE',
    actor: req.user,
    summary: `Archived outlet ${archived.name} (${archived.mallName})`,
  });
  res.status(httpStatus.OK).json({
    msg: 'Shop Archived',
    data: archived,
  });
});

export const restoreShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const restored = await restoreShopRecord(req.params.shopId);
  logger.info(`Shop restored: ${restored.name} (${restored.id})`);
  await recordAuditLog({
    entityType: 'Shop',
    entityId: String(restored.id || restored._id),
    entityName: restored.name,
    action: 'RESTORE',
    actor: req.user,
    summary: `Restored outlet ${restored.name} (${restored.status})`,
  });
  res.status(httpStatus.OK).json({
    msg: 'Shop Restored',
    data: restored,
  });
});
