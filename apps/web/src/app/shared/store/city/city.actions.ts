import { createAction, props } from '@ngrx/store';
import {
  CheckCityResponseDTO,
  CityDTO,
  CreateCityDTO,
  UpdateCityDTO,
} from '@mallcity/shared';

export const getCityList = createAction('[City API] Get City List');
export const getCityListSuccess = createAction(
  '[City API] Get City List Success',
  props<{ cities: CityDTO[] }>(),
);
export const getCityListFailure = createAction(
  '[City API] Get City List Failure',
  props<{ error: string }>(),
);

export const getAdminCityList = createAction('[Admin City API] Get Admin City List');
export const getAdminCityListSuccess = createAction(
  '[Admin City API] Get Admin City List Success',
  props<{ cities: CityDTO[] }>(),
);
export const getAdminCityListFailure = createAction(
  '[Admin City API] Get Admin City List Failure',
  props<{ error: string }>(),
);

export const toggleCityActive = createAction(
  '[Admin Component] Toggle City Active',
  props<{ id: string; isActive: boolean }>(),
);

export const checkCityName = createAction(
  '[Admin Component] Check City Name',
  props<{ cityCode: number; newCityName: CreateCityDTO }>(),
);
export const checkCityNameSuccess = createAction(
  '[Admin Component] Check City Name Success',
  props<{ checkCityResponse: CheckCityResponseDTO }>(),
);
export const checkCityNameFailure = createAction(
  '[Admin Component] Check City Name Failure',
  props<{ error: string }>(),
);

export const addCityName = createAction(
  '[Admin Component] Add City Name',
  props<{ cityObj: CreateCityDTO }>(),
);
export const addCityNameSuccess = createAction('[Admin Component] Add City Name Success');
export const addCityNameFailure = createAction(
  '[Admin Component] Add City Name Failure',
  props<{ error: string }>(),
);

export const updateCity = createAction(
  '[Admin Component] Update City',
  props<{ id: string; cityObj: UpdateCityDTO }>(),
);
export const updateCitySuccess = createAction(
  '[Admin Component] Update City Success',
  props<{ city: CityDTO }>(),
);
export const updateCityFailure = createAction(
  '[Admin Component] Update City Failure',
  props<{ error: string }>(),
);
