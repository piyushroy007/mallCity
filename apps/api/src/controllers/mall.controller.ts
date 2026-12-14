import fs from 'fs';
import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import {
  resolveCityReference,
  updateMallAndSyncChildren,
} from '../services/catalog-relationship.service';
import {
  archiveMallRecord,
  createMallRecord,
  getMallOverview,
  listMalls,
  restoreMallRecord,
} from '../services/mall.service';

export const getAllMalls = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { city, cityId, cityCode, openNow, at, includeUnpublished } = req.query;
  const malls = await listMalls({
    city: typeof city === 'string' ? city : undefined,
    cityId: typeof cityId === 'string' ? cityId : undefined,
    cityCode: typeof cityCode === 'string' ? cityCode : undefined,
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
  logger.info(`Fetched ${malls.length} malls`);
  res.status(httpStatus.OK).json(malls);
});

export const getMallsByCity = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const param = req.params.cityId;
  const { openNow, at, includeUnpublished } = req.query;
  const cityDoc =
    /^[0-9a-fA-F]{24}$/.test(param)
      ? await resolveCityReference({ cityId: param })
      : !Number.isNaN(Number(param))
        ? await resolveCityReference({ cityCode: Number(param) })
        : await resolveCityReference({ city: param });

  const malls = await listMalls({
    cityId: cityDoc.id,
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
  res.status(httpStatus.OK).json(malls);
});

export const getOneMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { cityId, city, cityCode, at, includeUnpublished } = req.query;
  const overview = await getMallOverview(req.params.mallId, {
    cityId: typeof cityId === 'string' ? cityId : undefined,
    city: typeof city === 'string' ? city : undefined,
    cityCode: typeof cityCode === 'string' ? cityCode : undefined,
    at: typeof at === 'string' ? at : undefined,
    includeUnpublished:
      typeof includeUnpublished === 'boolean' || typeof includeUnpublished === 'string'
        ? includeUnpublished
        : undefined,
  });
  res.status(httpStatus.OK).json(overview);
});

export const createMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  try {
    const mallInput = { ...req.body };
    if (req.file) {
      mallInput.mallImg = `/uploads/mall/${req.file.filename}`;
    }

    const newMall = await createMallRecord(mallInput);
    logger.info(`Mall created: ${newMall.name} in ${newMall.city} (${newMall.cityId?.toString()})`);

    res.status(httpStatus.CREATED).json({
      msg: 'Mall Added',
      name: newMall.name,
      data: newMall,
    });
  } catch (err) {
    if (req.file?.path) {
      await fs.promises.unlink(req.file.path).catch(() => undefined);
    }
    throw err;
  }
});

export const updateMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  try {
    const updateInput = { ...req.body };
    if (req.file) {
      updateInput.mallImg = `/uploads/mall/${req.file.filename}`;
    }

    const { mall: updatedMall, syncedShopsCount } = await updateMallAndSyncChildren(
      req.params.mallId,
      updateInput,
    );
    logger.info(`Mall updated: ${updatedMall.name} (${updatedMall.id}); synced ${syncedShopsCount} shops`);

    res.status(httpStatus.OK).json({
      msg: 'Mall Updated',
      data: updatedMall,
    });
  } catch (err) {
    if (req.file?.path) {
      await fs.promises.unlink(req.file.path).catch(() => undefined);
    }
    throw err;
  }
});

export const archiveMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const archived = await archiveMallRecord(req.params.mallId);
  logger.info(`Mall archived: ${archived.name} (${archived.id})`);
  res.status(httpStatus.OK).json({
    msg: 'Mall Archived',
    data: archived,
  });
});

export const restoreMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const restored = await restoreMallRecord(req.params.mallId);
  logger.info(`Mall restored: ${restored.name} (${restored.id})`);
  res.status(httpStatus.OK).json({
    msg: 'Mall Restored',
    data: restored,
  });
});
