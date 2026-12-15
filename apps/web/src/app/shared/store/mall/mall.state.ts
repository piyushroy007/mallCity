import { MallDTO, PaginationMetaDTO } from '@mallcity/shared';
import { MallQueryFilters } from '../../../core/services/mall.service';

export const MALL_FEATURE_KEY = 'mall';

export const DEFAULT_MALL_PAGE_META: PaginationMetaDTO = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export interface MallState {
  malls: MallDTO[];
  adminMalls: MallDTO[];
  pagedMalls: MallDTO[];
  pagedMallsMeta: PaginationMetaDTO;
  lastMallsQuery: MallQueryFilters;
  adminPagedMalls: MallDTO[];
  adminMallsMeta: PaginationMetaDTO;
  lastAdminMallsQuery: MallQueryFilters;
  loading: boolean;
  error: string | null;
}

export const initialMallState: MallState = {
  malls: [],
  adminMalls: [],
  pagedMalls: [],
  pagedMallsMeta: DEFAULT_MALL_PAGE_META,
  lastMallsQuery: { page: 1, limit: 12 },
  adminPagedMalls: [],
  adminMallsMeta: DEFAULT_MALL_PAGE_META,
  lastAdminMallsQuery: { includeUnpublished: true, page: 1, limit: 10 },
  loading: false,
  error: null,
};
