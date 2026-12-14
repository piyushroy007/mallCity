import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import path from 'path';
import fs from 'fs';
import { updateCityAndSyncChildren } from '../services/catalog-relationship.service';
import { IndianCitiesPayloadDTO, IndianCityReferenceDTO } from '@mallcity/shared';
import {
  createCityRecord,
  findCityForCheck,
  listCities,
} from '../services/city.service';

// Load Indian cities dataset safely
let citiesData: IndianCitiesPayloadDTO = { cities: [] };
try {
  const dataPath = path.resolve(__dirname, '../assets/cities.json');
  if (fs.existsSync(dataPath)) {
    citiesData = JSON.parse(fs.readFileSync(dataPath, 'utf-8')) as IndianCitiesPayloadDTO;
  }
} catch (err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  logger.warn(`Could not load cities.json: ${message}`);
}

export const getAllCities = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { q, countryCode, state, includeInactive } = req.query;
  const cities = await listCities({
    q: typeof q === 'string' ? q : undefined,
    countryCode: typeof countryCode === 'string' ? countryCode : undefined,
    state: typeof state === 'string' ? state : undefined,
    includeInactive:
      typeof includeInactive === 'boolean' || typeof includeInactive === 'string'
        ? includeInactive
        : undefined,
  });
  logger.info(`Fetched ${cities.length} cities`);
  res.status(httpStatus.OK).json(cities);
});

export const getOneCity = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const response = await findCityForCheck(req.params.cityId);
  res.status(httpStatus.OK).json(response);
});

export const createCity = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const newCity = await createCityRecord(req.body);
  logger.info(`New city created: ${newCity.name} (${newCity.cityCode}) by admin`);

  res.status(httpStatus.CREATED).json({
    msg: 'City Added',
    name: newCity.name,
    data: newCity,
  });
});

export const updateCity = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { cityId } = req.params;
  const { city: updatedCity, syncedMallsCount, syncedShopsCount } = await updateCityAndSyncChildren(
    cityId,
    req.body,
  );

  logger.info(
    `City updated: ${updatedCity.name} (${updatedCity.id}); synced ${syncedMallsCount} malls and ${syncedShopsCount} shops`,
  );
  res.status(httpStatus.OK).json({
    msg: 'City Updated',
    data: updatedCity,
  });
});

export const getIndianCities = catchAsync(async (req: Request, res: Response): Promise<void> => {
  res.status(httpStatus.OK).json(citiesData);
});

export const getIndianCitiesByState = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const state = req.params.state.toLowerCase();
  const filtered = citiesData.cities.filter(
    (c: IndianCityReferenceDTO) => Boolean(c.State) && c.State.toLowerCase() === state,
  );
  res.status(httpStatus.OK).json(filtered);
});

export const getIndianCitiesByDistrict = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const district = req.params.district.toLowerCase();
  const filtered = citiesData.cities.filter(
    (c: IndianCityReferenceDTO) => Boolean(c.District) && c.District.toLowerCase() === district,
  );
  res.status(httpStatus.OK).json(filtered);
});
