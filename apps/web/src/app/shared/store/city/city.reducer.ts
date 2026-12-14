import { createReducer, on } from '@ngrx/store';
import {
  addCityNameSuccess,
  addCityNameFailure,
  checkCityNameFailure,
  checkCityNameSuccess,
  getAdminCityList,
  getAdminCityListFailure,
  getAdminCityListSuccess,
  getCityList,
  getCityListFailure,
  getCityListSuccess,
  updateCityFailure,
  updateCitySuccess,
} from './city.actions';
import { CityState, initialCityState } from './city.state';
import { sameEntityId } from '../entity.utils';

export const cityReducer = createReducer(
  initialCityState,
  on(getCityList, getAdminCityList, (state): CityState => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(getCityListSuccess, (state, { cities }): CityState => ({
    ...state,
    cities,
    loading: false,
  })),
  on(getAdminCityListSuccess, (state, { cities }): CityState => ({
    ...state,
    adminCities: cities,
    loading: false,
  })),
  on(
    getCityListFailure,
    getAdminCityListFailure,
    checkCityNameFailure,
    addCityNameFailure,
    updateCityFailure,
    (state, { error }): CityState => ({
      ...state,
      loading: false,
      error,
    }),
  ),
  on(checkCityNameSuccess, (state, { checkCityResponse }): CityState => ({
    ...state,
    checkCityResponse,
  })),
  on(addCityNameSuccess, (state): CityState => ({
    ...state,
    checkCityResponse: {
      cityCode: 0,
      msg: '',
      name: '',
      state: '',
      value: false,
    },
    error: null,
  })),
  on(updateCitySuccess, (state, { city }): CityState => ({
    ...state,
    cities: state.cities.map((c) => (sameEntityId(c, city) ? city : c)),
    adminCities: state.adminCities.map((c) => (sameEntityId(c, city) ? city : c)),
    error: null,
  })),
);
