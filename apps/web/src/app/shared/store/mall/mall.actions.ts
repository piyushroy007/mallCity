import { createAction, props } from '@ngrx/store';
import { MallDTO, PagedResponseDTO, UpdateMallDTO } from '@mallcity/shared';
import { MallQueryFilters } from '../../../core/services/mall.service';

export const getMallList = createAction(
  '[Mall API] Get Mall List',
  props<{ cityName?: string }>(),
);
export const getMallListSuccess = createAction(
  '[Mall API] Get Mall List Success',
  props<{ malls: MallDTO[] }>(),
);
export const getMallListFailure = createAction(
  '[Mall API] Get Mall List Failure',
  props<{ error: string }>(),
);

export const getPagedMalls = createAction(
  '[Mall API] Get Paged Malls',
  props<{ filters?: MallQueryFilters }>(),
);
export const getPagedMallsSuccess = createAction(
  '[Mall API] Get Paged Malls Success',
  props<{ response: PagedResponseDTO<MallDTO> }>(),
);
export const getPagedMallsFailure = createAction(
  '[Mall API] Get Paged Malls Failure',
  props<{ error: string }>(),
);

export const getAdminMallList = createAction('[Admin Mall API] Get Admin Mall List');
export const getAdminMallListSuccess = createAction(
  '[Admin Mall API] Get Admin Mall List Success',
  props<{ malls: MallDTO[] }>(),
);
export const getAdminMallListFailure = createAction(
  '[Admin Mall API] Get Admin Mall List Failure',
  props<{ error: string }>(),
);

export const getAdminPagedMalls = createAction(
  '[Admin Mall API] Get Admin Paged Malls',
  props<{ filters?: MallQueryFilters }>(),
);
export const getAdminPagedMallsSuccess = createAction(
  '[Admin Mall API] Get Admin Paged Malls Success',
  props<{ response: PagedResponseDTO<MallDTO> }>(),
);
export const getAdminPagedMallsFailure = createAction(
  '[Admin Mall API] Get Admin Paged Malls Failure',
  props<{ error: string }>(),
);

export const addMall = createAction(
  '[Admin Component] Add Mall',
  props<{ formData: FormData }>(),
);
export const addMallSuccess = createAction('[Admin Component] Add Mall Success');
export const addMallFailure = createAction(
  '[Admin Component] Add Mall Failure',
  props<{ error: string }>(),
);

export const updateMall = createAction(
  '[Admin Component] Update Mall',
  props<{ mallId: string; payload: FormData | UpdateMallDTO }>(),
);
export const updateMallSuccess = createAction(
  '[Admin Component] Update Mall Success',
  props<{ mall: MallDTO }>(),
);
export const updateMallFailure = createAction(
  '[Admin Component] Update Mall Failure',
  props<{ error: string }>(),
);

export const archiveMall = createAction(
  '[Admin Component] Archive Mall',
  props<{ mallId: string }>(),
);
export const archiveMallSuccess = createAction(
  '[Admin Component] Archive Mall Success',
  props<{ mall: MallDTO }>(),
);
export const archiveMallFailure = createAction(
  '[Admin Component] Archive Mall Failure',
  props<{ error: string }>(),
);

export const restoreMall = createAction(
  '[Admin Component] Restore Mall',
  props<{ mallId: string }>(),
);
export const restoreMallSuccess = createAction(
  '[Admin Component] Restore Mall Success',
  props<{ mall: MallDTO }>(),
);
export const restoreMallFailure = createAction(
  '[Admin Component] Restore Mall Failure',
  props<{ error: string }>(),
);
