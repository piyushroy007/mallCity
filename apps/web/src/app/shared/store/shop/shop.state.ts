import { PaginationMetaDTO, ShopDTO } from '@mallcity/shared';
import { ShopQueryFilters } from '../../../core/services/shop.service';

export const SHOP_FEATURE_KEY = 'shop';

export const DEFAULT_SHOP_PAGE_META: PaginationMetaDTO = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export interface ShopState {
  shops: ShopDTO[];
  adminShops: ShopDTO[];
  pagedShops: ShopDTO[];
  pagedShopsMeta: PaginationMetaDTO;
  lastShopsQuery: ShopQueryFilters;
  adminPagedShops: ShopDTO[];
  adminShopsMeta: PaginationMetaDTO;
  lastAdminShopsQuery: ShopQueryFilters;
  loading: boolean;
  error: string | null;
}

export const initialShopState: ShopState = {
  shops: [],
  adminShops: [],
  pagedShops: [],
  pagedShopsMeta: DEFAULT_SHOP_PAGE_META,
  lastShopsQuery: { page: 1, limit: 12 },
  adminPagedShops: [],
  adminShopsMeta: DEFAULT_SHOP_PAGE_META,
  lastAdminShopsQuery: { includeUnpublished: true, page: 1, limit: 10 },
  loading: false,
  error: null,
};
