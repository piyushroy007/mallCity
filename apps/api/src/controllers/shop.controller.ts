import fs from 'fs';
import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { ShopModel } from '../models/shop.model';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import { buildShopFilter, resolveMallReference } from '../services/catalog-relationship.service';

export const getAllShops = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { mallId, mallName, floorNo, shopType, city, cityId } = req.query;
  const filter = await buildShopFilter({
    mallId: typeof mallId === 'string' ? mallId : undefined,
    mallName: typeof mallName === 'string' ? mallName : undefined,
    floorNo: typeof floorNo === 'string' ? floorNo : undefined,
    shopType: typeof shopType === 'string' ? shopType : undefined,
    city: typeof city === 'string' ? city : undefined,
    cityId: typeof cityId === 'string' ? cityId : undefined,
  });

  const shops = await ShopModel.find(filter).sort({ name: 1 });
  logger.info(`Fetched ${shops.length} shops with filters: ${JSON.stringify(filter)}`);
  res.status(httpStatus.OK).json(shops);
});

export const createShop = catchAsync(async (req: Request, res: Response): Promise<void> => {
  try {
    const { mall, cityName } = await resolveMallReference({
      mallId: req.body.mallId,
      mallName: req.body.mallName,
      cityId: req.body.cityId,
      cityCode: req.body.cityCode,
      city: req.body.city,
    });

    const shopData = {
      ...req.body,
      mallId: mall._id,
      mallName: mall.name,
      city: cityName,
    };

    if (req.file) {
      shopData.shopImg = `/uploads/shop/${req.file.filename}`;
    } else if (!shopData.shopImg) {
      shopData.shopImg = 'assets/images/m1.jpg'; // fallback
    }

    const newShop = await ShopModel.create(shopData);
    logger.info(`Shop created: ${newShop.name} in ${newShop.mallName} (${mall.id})`);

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
