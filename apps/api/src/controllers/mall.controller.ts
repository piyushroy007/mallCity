import fs from 'fs';
import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { MallModel } from '../models/mall.model';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import { buildMallFilter, resolveCityReference } from '../services/catalog-relationship.service';

export const getAllMalls = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { city, cityId, cityCode } = req.query;
  const filter = await buildMallFilter({
    city: typeof city === 'string' ? city : undefined,
    cityId: typeof cityId === 'string' ? cityId : undefined,
    cityCode: typeof cityCode === 'string' ? cityCode : undefined,
  });

  const malls = await MallModel.find(filter).sort({ name: 1 });
  logger.info(`Fetched ${malls.length} malls`);
  res.status(httpStatus.OK).json(malls);
});

export const createMall = catchAsync(async (req: Request, res: Response): Promise<void> => {
  try {
    const cityDoc = await resolveCityReference({
      cityId: req.body.cityId,
      cityCode: req.body.cityCode,
      city: req.body.city,
    });

    const mallData = {
      ...req.body,
      cityId: cityDoc._id,
      city: cityDoc.name,
      cityCode: cityDoc.cityCode,
    };

    if (req.file) {
      mallData.mallImg = `/uploads/mall/${req.file.filename}`;
    } else if (!mallData.mallImg) {
      mallData.mallImg = 'assets/images/m1.jpg'; // fallback
    }

    const newMall = await MallModel.create(mallData);
    logger.info(`Mall created: ${newMall.name} in ${newMall.city} (${cityDoc.id})`);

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
