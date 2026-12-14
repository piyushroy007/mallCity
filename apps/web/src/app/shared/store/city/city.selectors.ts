import { createFeatureSelector, createSelector } from '@ngrx/store';
import { CITY_FEATURE_KEY, CityState } from './city.state';

export const selectCityState = createFeatureSelector<CityState>(CITY_FEATURE_KEY);

export const selectCities = createSelector(selectCityState, (state) => state.cities);
export const selectAdminCities = createSelector(selectCityState, (state) => state.adminCities);
export const selectCheckCityResponse = createSelector(
  selectCityState,
  (state) => state.checkCityResponse,
);
export const selectCityLoading = createSelector(selectCityState, (state) => state.loading);
export const selectCityError = createSelector(selectCityState, (state) => state.error);
