import { createFeatureSelector, createSelector } from '@ngrx/store';
import { MALL_FEATURE_KEY, MallState } from './mall.state';

export const selectMallState = createFeatureSelector<MallState>(MALL_FEATURE_KEY);

export const selectMalls = createSelector(selectMallState, (state) => state.malls);
export const selectPagedMalls = createSelector(selectMallState, (state) => state.pagedMalls);
export const selectPagedMallsMeta = createSelector(selectMallState, (state) => state.pagedMallsMeta);
export const selectLastMallsQuery = createSelector(selectMallState, (state) => state.lastMallsQuery);
export const selectAdminMalls = createSelector(selectMallState, (state) => state.adminMalls);
export const selectAdminPagedMalls = createSelector(
  selectMallState,
  (state) => state.adminPagedMalls,
);
export const selectAdminMallsMeta = createSelector(
  selectMallState,
  (state) => state.adminMallsMeta,
);
export const selectLastAdminMallsQuery = createSelector(
  selectMallState,
  (state) => state.lastAdminMallsQuery,
);
export const selectMallLoading = createSelector(selectMallState, (state) => state.loading);
export const selectMallError = createSelector(selectMallState, (state) => state.error);
