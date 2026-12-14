import fs from 'fs';
import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import {
  archiveShopRecord,
  createShopRecord,
  getShopDetail,
  listShops,
  restoreShopRecord,
  updateShopRecord,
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
    q,
    city,
    cityId,
    brandId,
    openNow,
    at,
    includeUnpublished,
  } = req.query;

  const shops = await listShops({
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
    q: typeof q === 'string' ? q : undefined,
    openNow:
      typeof openNow === 'boolean' || typeof openNow === 'string'
        ? openNow
        : undefined,
    at: typeof at === 'string' ? at : undefined,
    includeUnpublished:
      typeof includeUnpublished === 'boolean' || typeof includeUnpublished === 'string'
        ? includeUnpublished
        : undefined,
  });

  logger.info(`Fetched ${shops.length} shops`);
  res.status(httpStatus.OK).json(shops);
});

export const getOneShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { mallId, at, includeUnpublished } = req.query;
  const detail = await getShopDetail(req.params.shopId, {
    mallId: typeof mallId === 'string' ? mallId : undefined,
    at: typeof at === 'string' ? at : undefined,
    includeUnpublished:
      typeof includeUnpublished === 'boolean' || typeof includeUnpublished === 'string'
        ? includeUnpublished
        : undefined,
  });
  res.status(httpStatus.OK).json(detail);
});

export const createShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  try {
    const shopInput = { ...req.body };
    if (req.file) {
      shopInput.shopImg = `/uploads/shop/${req.file.filename}`;
    }

    const newShop = await createShopRecord(shopInput);
    logger.info(`Shop created: ${newShop.name} in ${newShop.mallName} (${newShop.mallId?.toString()})`);

    res.status(httpStatus.CREATED).json({
      msg: 'Shop Added',
      name: newShop.name,
      data: newShop,
    });
  } catch (err) {
    if (req.file?.path) {
      await fs.promises.unlink(req.file.path).catch(() => undefined);
    }
    throw err;
  }
});

export const updateShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  try {
    const updateInput = { ...req.body };
    if (req.file) {
      updateInput.shopImg = `/uploads/shop/${req.file.filename}`;
    }

    const updatedShop = await updateShopRecord(req.params.shopId, updateInput);
    logger.info(`Shop updated: ${updatedShop.name} (${updatedShop.id})`);

    res.status(httpStatus.OK).json({
      msg: 'Shop Updated',
      data: updatedShop,
    });
  } catch (err) {
    if (req.file?.path) {
      await fs.promises.unlink(req.file.path).catch(() => undefined);
    }
    throw err;
  }
});

export const archiveShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const archived = await archiveShopRecord(req.params.shopId);
  logger.info(`Shop archived: ${archived.name} (${archived.id})`);
  res.status(httpStatus.OK).json({
    msg: 'Shop Archived',
    data: archived,
  });
});

export const restoreShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const restored = await restoreShopRecord(req.params.shopId);
  logger.info(`Shop restored: ${restored.name} (${restored.id})`);
  res.status(httpStatus.OK).json({
    msg: 'Shop Restored',
    data: restored,
  });
});
