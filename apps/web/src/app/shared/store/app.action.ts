import { createAction, props } from '@ngrx/store';
import {
  CheckCityResponseDTO,
  CityDTO,
  CreateCityDTO,
  MallDTO,
  ShopDTO,
  UpdateCityDTO,
  UpdateMallDTO,
  UpdateShopDTO,
} from '@mallcity/shared';

// City Actions
export const getCityList = createAction('[City API] Get City List');
export const getCityListSuccess = createAction(
  '[City API] Get City List Success',
  props<{ cities: CityDTO[] }>()
);
export const getCityListFailure = createAction(
  '[City API] Get City List Failure',
  props<{ error: string }>()
);

export const getAdminCityList = createAction('[Admin City API] Get Admin City List');
export const getAdminCityListSuccess = createAction(
  '[Admin City API] Get Admin City List Success',
  props<{ cities: CityDTO[] }>()
);
export const getAdminCityListFailure = createAction(
  '[Admin City API] Get Admin City List Failure',
  props<{ error: string }>()
);

export const toggleCityActive = createAction(
  '[Admin Component] Toggle City Active',
  props<{ id: string; isActive: boolean }>()
);

export const checkCityName = createAction(
  '[Admin Component] Check City Name',
  props<{ cityCode: number; newCityName: CreateCityDTO }>()
);
export const checkCityNameSuccess = createAction(
  '[Admin Component] Check City Name Success',
  props<{ checkCityResponse: CheckCityResponseDTO }>()
);
export const checkCityNameFailure = createAction(
  '[Admin Component] Check City Name Failure',
  props<{ error: string }>()
);

export const addCityName = createAction(
  '[Admin Component] Add City Name',
  props<{ cityObj: CreateCityDTO }>()
);
export const addCityNameSuccess = createAction('[Admin Component] Add City Name Success');
export const addCityNameFailure = createAction(
  '[Admin Component] Add City Name Failure',
  props<{ error: string }>()
);

export const updateCity = createAction(
  '[Admin Component] Update City',
  props<{ id: string; cityObj: UpdateCityDTO }>()
);
export const updateCitySuccess = createAction(
  '[Admin Component] Update City Success',
  props<{ city: CityDTO }>()
);
export const updateCityFailure = createAction(
  '[Admin Component] Update City Failure',
  props<{ error: string }>()
);

// Mall Actions
export const getMallList = createAction(
  '[Mall API] Get Mall List',
  props<{ cityName?: string }>()
);
export const getMallListSuccess = createAction(
  '[Mall API] Get Mall List Success',
  props<{ malls: MallDTO[] }>()
);
export const getMallListFailure = createAction(
  '[Mall API] Get Mall List Failure',
  props<{ error: string }>()
);

export const addMall = createAction(
  '[Admin Component] Add Mall',
  props<{ formData: FormData }>()
);
export const addMallSuccess = createAction('[Admin Component] Add Mall Success');
export const addMallFailure = createAction(
  '[Admin Component] Add Mall Failure',
  props<{ error: string }>()
);

export const getAdminMallList = createAction('[Admin Mall API] Get Admin Mall List');
export const getAdminMallListSuccess = createAction(
  '[Admin Mall API] Get Admin Mall List Success',
  props<{ malls: MallDTO[] }>()
);
export const getAdminMallListFailure = createAction(
  '[Admin Mall API] Get Admin Mall List Failure',
  props<{ error: string }>()
);

export const updateMall = createAction(
  '[Admin Component] Update Mall',
  props<{ mallId: string; payload: FormData | UpdateMallDTO }>()
);
export const updateMallSuccess = createAction(
  '[Admin Component] Update Mall Success',
  props<{ mall: MallDTO }>()
);
export const updateMallFailure = createAction(
  '[Admin Component] Update Mall Failure',
  props<{ error: string }>()
);

export const archiveMall = createAction(
  '[Admin Component] Archive Mall',
  props<{ mallId: string }>()
);
export const archiveMallSuccess = createAction(
  '[Admin Component] Archive Mall Success',
  props<{ mall: MallDTO }>()
);
export const archiveMallFailure = createAction(
  '[Admin Component] Archive Mall Failure',
  props<{ error: string }>()
);

export const restoreMall = createAction(
  '[Admin Component] Restore Mall',
  props<{ mallId: string }>()
);
export const restoreMallSuccess = createAction(
  '[Admin Component] Restore Mall Success',
  props<{ mall: MallDTO }>()
);
export const restoreMallFailure = createAction(
  '[Admin Component] Restore Mall Failure',
  props<{ error: string }>()
);

// Shop Actions
export const getShopList = createAction(
  '[Shop API] Get Shop List',
  props<{ filters?: { mallId?: string; mallName?: string; floorNo?: string; shopType?: string } }>()
);
export const getShopListSuccess = createAction(
  '[Shop API] Get Shop List Success',
  props<{ shops: ShopDTO[] }>()
);
export const getShopListFailure = createAction(
  '[Shop API] Get Shop List Failure',
  props<{ error: string }>()
);

export const addShop = createAction(
  '[Admin Component] Add Shop',
  props<{ formData: FormData }>()
);
export const addShopSuccess = createAction('[Admin Component] Add Shop Success');
export const addShopFailure = createAction(
  '[Admin Component] Add Shop Failure',
  props<{ error: string }>()
);

export const getAdminShopList = createAction('[Admin Shop API] Get Admin Shop List');
export const getAdminShopListSuccess = createAction(
  '[Admin Shop API] Get Admin Shop List Success',
  props<{ shops: ShopDTO[] }>()
);
export const getAdminShopListFailure = createAction(
  '[Admin Shop API] Get Admin Shop List Failure',
  props<{ error: string }>()
);

export const updateShop = createAction(
  '[Admin Component] Update Shop',
  props<{ shopId: string; payload: FormData | UpdateShopDTO }>()
);
export const updateShopSuccess = createAction(
  '[Admin Component] Update Shop Success',
  props<{ shop: ShopDTO }>()
);
export const updateShopFailure = createAction(
  '[Admin Component] Update Shop Failure',
  props<{ error: string }>()
);

export const archiveShop = createAction(
  '[Admin Component] Archive Shop',
  props<{ shopId: string }>()
);
export const archiveShopSuccess = createAction(
  '[Admin Component] Archive Shop Success',
  props<{ shop: ShopDTO }>()
);
export const archiveShopFailure = createAction(
  '[Admin Component] Archive Shop Failure',
  props<{ error: string }>()
);

export const restoreShop = createAction(
  '[Admin Component] Restore Shop',
  props<{ shopId: string }>()
);
export const restoreShopSuccess = createAction(
  '[Admin Component] Restore Shop Success',
  props<{ shop: ShopDTO }>()
);
export const restoreShopFailure = createAction(
  '[Admin Component] Restore Shop Failure',
  props<{ error: string }>()
);
