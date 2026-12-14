import { createReducer, on } from '@ngrx/store';
import {
  addShopFailure,
  addShopSuccess,
  archiveShopFailure,
  archiveShopSuccess,
  getAdminShopList,
  getAdminShopListFailure,
  getAdminShopListSuccess,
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
  on(getShopListSuccess, (state, { shops }): ShopState => ({
    ...state,
    shops,
    loading: false,
  })),
  on(getAdminShopListSuccess, (state, { shops }): ShopState => ({
    ...state,
    adminShops: shops,
    loading: false,
  })),
  on(
    getShopListFailure,
    getAdminShopListFailure,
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
    error: null,
  })),
);
