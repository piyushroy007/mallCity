import { PagedResponseDTO, PaginationMetaDTO, PaginationQueryDTO } from '../models/api.dto';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

export function normalizePagination(
  query: PaginationQueryDTO = {},
  defaultLimit = DEFAULT_PAGE_LIMIT,
  maxLimit = MAX_PAGE_LIMIT,
): { page: number; limit: number; skip: number } {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : DEFAULT_PAGE;
  const boundedDefault = Math.min(Math.max(1, Math.floor(defaultLimit)), maxLimit);
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), maxLimit)
      : boundedDefault;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

export function buildPaginationMeta(
  total: number,
  page: number,
  limit: number,
): PaginationMetaDTO {
  const safeTotal = Math.max(0, Math.floor(total));
  const totalPages = Math.max(1, Math.ceil(safeTotal / limit));
  return {
    page,
    limit,
    total: safeTotal,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

export function paginateArray<T>(
  allItems: T[],
  query: PaginationQueryDTO = {},
): PagedResponseDTO<T> {
  const { page, limit, skip } = normalizePagination(query);
  return {
    items: allItems.slice(skip, skip + limit),
    meta: buildPaginationMeta(allItems.length, page, limit),
  };
}
