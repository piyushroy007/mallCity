import { createFeatureSelector, createSelector } from '@ngrx/store';
import { SHOP_FEATURE_KEY, ShopState } from './shop.state';

export const selectShopState = createFeatureSelector<ShopState>(SHOP_FEATURE_KEY);

export const selectShops = createSelector(selectShopState, (state) => state.shops);
export const selectAdminShops = createSelector(selectShopState, (state) => state.adminShops);
export const selectShopLoading = createSelector(selectShopState, (state) => state.loading);
export const selectShopError = createSelector(selectShopState, (state) => state.error);
