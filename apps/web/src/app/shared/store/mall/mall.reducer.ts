import { createReducer, on } from '@ngrx/store';
import {
  addMallFailure,
  addMallSuccess,
  archiveMallFailure,
  archiveMallSuccess,
  getAdminMallList,
  getAdminMallListFailure,
  getAdminMallListSuccess,
  getAdminPagedMalls,
  getAdminPagedMallsFailure,
  getAdminPagedMallsSuccess,
  getMallList,
  getMallListFailure,
  getMallListSuccess,
  getPagedMalls,
  getPagedMallsFailure,
  getPagedMallsSuccess,
  restoreMallFailure,
  restoreMallSuccess,
  updateMallFailure,
  updateMallSuccess,
} from './mall.actions';
import { initialMallState, MallState } from './mall.state';
import { sameEntityId } from '../entity.utils';

export const mallReducer = createReducer(
  initialMallState,
  on(getMallList, getAdminMallList, (state): MallState => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(getPagedMalls, (state, { filters }): MallState => ({
    ...state,
    lastMallsQuery: filters ?? state.lastMallsQuery,
    loading: true,
    error: null,
  })),
  on(getAdminPagedMalls, (state, { filters }): MallState => ({
    ...state,
    lastAdminMallsQuery: filters ?? state.lastAdminMallsQuery,
    loading: true,
    error: null,
  })),
  on(getMallListSuccess, (state, { malls }): MallState => ({
    ...state,
    malls,
    loading: false,
  })),
  on(getPagedMallsSuccess, (state, { response }): MallState => ({
    ...state,
    pagedMalls: response.items,
    pagedMallsMeta: response.meta,
    loading: false,
  })),
  on(getAdminMallListSuccess, (state, { malls }): MallState => ({
    ...state,
    adminMalls: malls,
    loading: false,
  })),
  on(getAdminPagedMallsSuccess, (state, { response }): MallState => ({
    ...state,
    adminPagedMalls: response.items,
    adminMallsMeta: response.meta,
    loading: false,
  })),
  on(
    getMallListFailure,
    getPagedMallsFailure,
    getAdminMallListFailure,
    getAdminPagedMallsFailure,
    addMallFailure,
    updateMallFailure,
    archiveMallFailure,
    restoreMallFailure,
    (state, { error }): MallState => ({
      ...state,
      loading: false,
      error,
    }),
  ),
  on(addMallSuccess, (state): MallState => ({
    ...state,
    error: null,
  })),
  on(updateMallSuccess, archiveMallSuccess, restoreMallSuccess, (state, { mall }): MallState => ({
    ...state,
    adminMalls: state.adminMalls.map((m) => (sameEntityId(m, mall) ? mall : m)),
    adminPagedMalls: state.adminPagedMalls.map((m) => (sameEntityId(m, mall) ? mall : m)),
    error: null,
  })),
);
