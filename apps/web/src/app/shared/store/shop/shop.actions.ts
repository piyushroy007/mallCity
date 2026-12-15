import { createAction, props } from '@ngrx/store';
import { PagedResponseDTO, ShopDTO, UpdateShopDTO } from '@mallcity/shared';
import { ShopQueryFilters } from '../../../core/services/shop.service';

export const getShopList = createAction(
  '[Shop API] Get Shop List',
  props<{ filters?: ShopQueryFilters }>(),
);
export const getShopListSuccess = createAction(
  '[Shop API] Get Shop List Success',
  props<{ shops: ShopDTO[] }>(),
);
export const getShopListFailure = createAction(
  '[Shop API] Get Shop List Failure',
  props<{ error: string }>(),
);

export const getPagedShops = createAction(
  '[Shop API] Get Paged Shops',
  props<{ filters?: ShopQueryFilters }>(),
);
export const getPagedShopsSuccess = createAction(
  '[Shop API] Get Paged Shops Success',
  props<{ response: PagedResponseDTO<ShopDTO> }>(),
);
export const getPagedShopsFailure = createAction(
  '[Shop API] Get Paged Shops Failure',
  props<{ error: string }>(),
);

export const getAdminShopList = createAction('[Admin Shop API] Get Admin Shop List');
export const getAdminShopListSuccess = createAction(
  '[Admin Shop API] Get Admin Shop List Success',
  props<{ shops: ShopDTO[] }>(),
);
export const getAdminShopListFailure = createAction(
  '[Admin Shop API] Get Admin Shop List Failure',
  props<{ error: string }>(),
);

export const getAdminPagedShops = createAction(
  '[Admin Shop API] Get Admin Paged Shops',
  props<{ filters?: ShopQueryFilters }>(),
);
export const getAdminPagedShopsSuccess = createAction(
  '[Admin Shop API] Get Admin Paged Shops Success',
  props<{ response: PagedResponseDTO<ShopDTO> }>(),
);
export const getAdminPagedShopsFailure = createAction(
  '[Admin Shop API] Get Admin Paged Shops Failure',
  props<{ error: string }>(),
);

export const addShop = createAction(
  '[Admin Component] Add Shop',
  props<{ formData: FormData }>(),
);
export const addShopSuccess = createAction('[Admin Component] Add Shop Success');
export const addShopFailure = createAction(
  '[Admin Component] Add Shop Failure',
  props<{ error: string }>(),
);

export const updateShop = createAction(
  '[Admin Component] Update Shop',
  props<{ shopId: string; payload: FormData | UpdateShopDTO }>(),
);
export const updateShopSuccess = createAction(
  '[Admin Component] Update Shop Success',
  props<{ shop: ShopDTO }>(),
);
export const updateShopFailure = createAction(
  '[Admin Component] Update Shop Failure',
  props<{ error: string }>(),
);

export const archiveShop = createAction(
  '[Admin Component] Archive Shop',
  props<{ shopId: string }>(),
);
export const archiveShopSuccess = createAction(
  '[Admin Component] Archive Shop Success',
  props<{ shop: ShopDTO }>(),
);
export const archiveShopFailure = createAction(
  '[Admin Component] Archive Shop Failure',
  props<{ error: string }>(),
);

export const restoreShop = createAction(
  '[Admin Component] Restore Shop',
  props<{ shopId: string }>(),
);
export const restoreShopSuccess = createAction(
  '[Admin Component] Restore Shop Success',
  props<{ shop: ShopDTO }>(),
);
export const restoreShopFailure = createAction(
  '[Admin Component] Restore Shop Failure',
  props<{ error: string }>(),
);
