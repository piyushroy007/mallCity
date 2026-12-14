import { Action, createReducer, on } from '@ngrx/store';
import {
  getCityList,
  getCityListSuccess,
  getCityListFailure,
  getAdminCityList,
  getAdminCityListSuccess,
  getAdminCityListFailure,
  checkCityNameSuccess,
  addCityNameSuccess,
  updateCitySuccess,
  getMallList,
  getMallListSuccess,
  getMallListFailure,
  getAdminMallListSuccess,
  getAdminMallListFailure,
  updateMallSuccess,
  archiveMallSuccess,
  restoreMallSuccess,
  getShopList,
  getShopListSuccess,
  getShopListFailure,
  getAdminShopListSuccess,
  getAdminShopListFailure,
  updateShopSuccess,
  archiveShopSuccess,
  restoreShopSuccess,
} from './app.action';
import { initialState } from './app.state';
import { AppStateModel } from './app.model';

function sameEntityId(
  a: { id?: string; _id?: string },
  b: { id?: string; _id?: string },
): boolean {
  const idA = a.id || a._id;
  const idB = b.id || b._id;
  return Boolean(idA && idB && idA === idB);
}

export const appReducer = createReducer(
  initialState,

  // Cities
  on(getCityList, (state): AppStateModel => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(getCityListSuccess, (state, { cities }): AppStateModel => ({
    ...state,
    cities,
    loading: false,
  })),
  on(getCityListFailure, (state, { error }): AppStateModel => ({
    ...state,
    loading: false,
    error,
  })),
  on(getAdminCityListSuccess, (state, { cities }): AppStateModel => ({
    ...state,
    adminCities: cities,
    loading: false,
  })),
  on(getAdminCityListFailure, (state, { error }): AppStateModel => ({
    ...state,
    loading: false,
    error,
  })),
  on(checkCityNameSuccess, (state, { checkCityResponse }): AppStateModel => ({
    ...state,
    checkCityResponse,
  })),
  on(addCityNameSuccess, (state): AppStateModel => ({
    ...state,
    checkCityResponse: {
      cityCode: 0,
      msg: '',
      name: '',
      state: '',
      value: false,
    },
  })),
  on(updateCitySuccess, (state, { city }): AppStateModel => ({
    ...state,
    cities: state.cities.map((c) => (sameEntityId(c, city) ? city : c)),
    adminCities: state.adminCities.map((c) => (sameEntityId(c, city) ? city : c)),
  })),

  // Malls
  on(getMallList, (state): AppStateModel => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(getMallListSuccess, (state, { malls }): AppStateModel => ({
    ...state,
    malls,
    loading: false,
  })),
  on(getMallListFailure, (state, { error }): AppStateModel => ({
    ...state,
    loading: false,
    error,
  })),
  on(getAdminMallListSuccess, (state, { malls }): AppStateModel => ({
    ...state,
    adminMalls: malls,
    loading: false,
  })),
  on(getAdminMallListFailure, (state, { error }): AppStateModel => ({
    ...state,
    loading: false,
    error,
  })),
  on(updateMallSuccess, archiveMallSuccess, restoreMallSuccess, (state, { mall }): AppStateModel => ({
    ...state,
    adminMalls: state.adminMalls.map((m) => (sameEntityId(m, mall) ? mall : m)),
  })),

  // Shops
  on(getShopList, (state): AppStateModel => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(getShopListSuccess, (state, { shops }): AppStateModel => ({
    ...state,
    shops,
    loading: false,
  })),
  on(getShopListFailure, (state, { error }): AppStateModel => ({
    ...state,
    loading: false,
    error,
  })),
  on(getAdminShopListSuccess, (state, { shops }): AppStateModel => ({
    ...state,
    adminShops: shops,
    loading: false,
  })),
  on(getAdminShopListFailure, (state, { error }): AppStateModel => ({
    ...state,
    loading: false,
    error,
  })),
  on(updateShopSuccess, archiveShopSuccess, restoreShopSuccess, (state, { shop }): AppStateModel => ({
    ...state,
    adminShops: state.adminShops.map((s) => (sameEntityId(s, shop) ? shop : s)),
  })),
);

export function AppReducer(state: AppStateModel | undefined, action: Action) {
  return appReducer(state, action);
}
