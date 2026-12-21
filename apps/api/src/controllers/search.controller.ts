import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { catchAsync } from '../utils/catchAsync';
import { parseDateQueryParam } from '../utils/queryParams';
import { executeShoppingIntentSearch } from '../services/search.service';

function parseStringOrArray(value: unknown): string | string[] | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string');
  }
  return undefined;
}

export const searchCatalog = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { q, city, cityId, category, audience, brand, onlyMatches, openNow, at, page, limit } =
    req.query;

  const result = await executeShoppingIntentSearch({
    q: typeof q === 'string' ? q : undefined,
    city: typeof city === 'string' ? city : undefined,
    cityId: typeof cityId === 'string' ? cityId : undefined,
    category: parseStringOrArray(category),
    audience: parseStringOrArray(audience),
    brand: parseStringOrArray(brand),
    onlyMatches:
      typeof onlyMatches === 'boolean' || typeof onlyMatches === 'string'
        ? onlyMatches
        : undefined,
    openNow:
      typeof openNow === 'boolean' || typeof openNow === 'string' ? openNow : undefined,
    at: parseDateQueryParam(at),
    page: page !== undefined ? Number(page) : undefined,
    limit: limit !== undefined ? Number(limit) : undefined,
  });

  res.status(httpStatus.OK).json(result);
});
