import { createFeatureSelector, createSelector } from '@ngrx/store';
import { MALL_FEATURE_KEY, MallState } from './mall.state';

export const selectMallState = createFeatureSelector<MallState>(MALL_FEATURE_KEY);

export const selectMalls = createSelector(selectMallState, (state) => state.malls);
export const selectAdminMalls = createSelector(selectMallState, (state) => state.adminMalls);
export const selectMallLoading = createSelector(selectMallState, (state) => state.loading);
export const selectMallError = createSelector(selectMallState, (state) => state.error);
