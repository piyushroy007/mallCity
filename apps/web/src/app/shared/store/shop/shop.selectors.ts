import { createFeatureSelector, createSelector } from '@ngrx/store';
import { SHOP_FEATURE_KEY, ShopState } from './shop.state';

export const selectShopState = createFeatureSelector<ShopState>(SHOP_FEATURE_KEY);

export const selectShops = createSelector(selectShopState, (state) => state.shops);
export const selectPagedShops = createSelector(selectShopState, (state) => state.pagedShops);
export const selectPagedShopsMeta = createSelector(
  selectShopState,
  (state) => state.pagedShopsMeta,
);
export const selectLastShopsQuery = createSelector(
  selectShopState,
  (state) => state.lastShopsQuery,
);
export const selectAdminShops = createSelector(selectShopState, (state) => state.adminShops);
export const selectAdminPagedShops = createSelector(
  selectShopState,
  (state) => state.adminPagedShops,
);
export const selectAdminShopsMeta = createSelector(
  selectShopState,
  (state) => state.adminShopsMeta,
);
export const selectLastAdminShopsQuery = createSelector(
  selectShopState,
  (state) => state.lastAdminShopsQuery,
);
export const selectShopLoading = createSelector(selectShopState, (state) => state.loading);
export const selectShopError = createSelector(selectShopState, (state) => state.error);
