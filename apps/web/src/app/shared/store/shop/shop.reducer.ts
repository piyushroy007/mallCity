import { createReducer, on } from '@ngrx/store';
import {
  addShopFailure,
  addShopSuccess,
  archiveShopFailure,
  archiveShopSuccess,
  getAdminPagedShops,
  getAdminPagedShopsFailure,
  getAdminPagedShopsSuccess,
  getAdminShopList,
  getAdminShopListFailure,
  getAdminShopListSuccess,
  getPagedShops,
  getPagedShopsFailure,
  getPagedShopsSuccess,
  getShopList,
  getShopListFailure,
  getShopListSuccess,
  restoreShopFailure,
  restoreShopSuccess,
  updateShopFailure,
  updateShopSuccess,
} from './shop.actions';
import { initialShopState, ShopState } from './shop.state';
import { sameEntityId } from '../entity.utils';

export const shopReducer = createReducer(
  initialShopState,
  on(getShopList, getAdminShopList, (state): ShopState => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(getPagedShops, (state, { filters }): ShopState => ({
    ...state,
    lastShopsQuery: filters ?? state.lastShopsQuery,
    loading: true,
    error: null,
  })),
  on(getAdminPagedShops, (state, { filters }): ShopState => ({
    ...state,
    lastAdminShopsQuery: filters ?? state.lastAdminShopsQuery,
    loading: true,
    error: null,
  })),
  on(getShopListSuccess, (state, { shops }): ShopState => ({
    ...state,
    shops,
    loading: false,
  })),
  on(getPagedShopsSuccess, (state, { response }): ShopState => ({
    ...state,
    pagedShops: response.items,
    pagedShopsMeta: response.meta,
    loading: false,
  })),
  on(getAdminShopListSuccess, (state, { shops }): ShopState => ({
    ...state,
    adminShops: shops,
    loading: false,
  })),
  on(getAdminPagedShopsSuccess, (state, { response }): ShopState => ({
    ...state,
    adminPagedShops: response.items,
    adminShopsMeta: response.meta,
    loading: false,
  })),
  on(
    getShopListFailure,
    getPagedShopsFailure,
    getAdminShopListFailure,
    getAdminPagedShopsFailure,
    addShopFailure,
    updateShopFailure,
    archiveShopFailure,
    restoreShopFailure,
    (state, { error }): ShopState => ({
      ...state,
      loading: false,
      error,
    }),
  ),
  on(addShopSuccess, (state): ShopState => ({
    ...state,
    error: null,
  })),
  on(updateShopSuccess, archiveShopSuccess, restoreShopSuccess, (state, { shop }): ShopState => ({
    ...state,
    adminShops: state.adminShops.map((s) => (sameEntityId(s, shop) ? shop : s)),
    adminPagedShops: state.adminPagedShops.map((s) => (sameEntityId(s, shop) ? shop : s)),
    error: null,
  })),
);
