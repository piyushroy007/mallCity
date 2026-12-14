import { createReducer, on } from '@ngrx/store';
import {
  addMallFailure,
  addMallSuccess,
  archiveMallFailure,
  archiveMallSuccess,
  getAdminMallList,
  getAdminMallListFailure,
  getAdminMallListSuccess,
  getMallList,
  getMallListFailure,
  getMallListSuccess,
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
  on(getMallListSuccess, (state, { malls }): MallState => ({
    ...state,
    malls,
    loading: false,
  })),
  on(getAdminMallListSuccess, (state, { malls }): MallState => ({
    ...state,
    adminMalls: malls,
    loading: false,
  })),
  on(
    getMallListFailure,
    getAdminMallListFailure,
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
    error: null,
  })),
);
