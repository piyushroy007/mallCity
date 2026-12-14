import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { logger } from '../configs/logger';
import { buildRequestChangeSummary, recordAuditLog } from '../services/audit-log.service';
import { updateCityAndSyncChildren } from '../services/catalog-relationship.service';
import {
  createCityRecord,
  filterIndianCitiesByDistrict,
  filterIndianCitiesByState,
  findCityForCheck,
  getIndianCitiesCatalog,
  listCities,
} from '../services/city.service';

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
  await recordAuditLog({
    entityType: 'City',
    entityId: String(newCity.id || newCity._id),
    entityName: newCity.name,
    action: 'CREATE',
    actor: req.user,
    summary: `Created city ${newCity.name} (${newCity.state})`,
    changes: buildRequestChangeSummary(req.body as Record<string, unknown>),
  });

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
  await recordAuditLog({
    entityType: 'City',
    entityId: String(updatedCity.id || updatedCity._id),
    entityName: updatedCity.name,
    action: 'UPDATE',
    actor: req.user,
    summary: `Updated city ${updatedCity.name} (synced ${syncedMallsCount} malls, ${syncedShopsCount} shops)`,
    changes: buildRequestChangeSummary(req.body as Record<string, unknown>),
  });
  res.status(httpStatus.OK).json({
    msg: 'City Updated',
    data: updatedCity,
  });
});

export const getIndianCities = catchAsync(async (_req: Request, res: Response): Promise<void> => {
  res.status(httpStatus.OK).json(getIndianCitiesCatalog());
});

export const getIndianCitiesByState = catchAsync(async (req: Request, res: Response): Promise<void> => {
  res.status(httpStatus.OK).json(filterIndianCitiesByState(req.params.state));
});

export const getIndianCitiesByDistrict = catchAsync(async (req: Request, res: Response): Promise<void> => {
  res.status(httpStatus.OK).json(filterIndianCitiesByDistrict(req.params.district));
});
