import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { CityService } from '../../core/services/city.service';
import { MallService } from '../../core/services/mall.service';
import { ShopService } from '../../core/services/shop.service';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';
import { catchError, exhaustMap, map, switchMap } from 'rxjs/operators';
import {
  getCityList,
  getCityListSuccess,
  getCityListFailure,
  getAdminCityList,
  getAdminCityListSuccess,
  getAdminCityListFailure,
  checkCityName,
  checkCityNameSuccess,
  checkCityNameFailure,
  addCityName,
  addCityNameSuccess,
  addCityNameFailure,
  updateCity,
  updateCitySuccess,
  updateCityFailure,
  toggleCityActive,
  getMallList,
  getMallListSuccess,
  getMallListFailure,
  getAdminMallList,
  getAdminMallListSuccess,
  getAdminMallListFailure,
  addMall,
  addMallSuccess,
  addMallFailure,
  updateMall,
  updateMallSuccess,
  updateMallFailure,
  archiveMall,
  archiveMallSuccess,
  archiveMallFailure,
  restoreMall,
  restoreMallSuccess,
  restoreMallFailure,
  getShopList,
  getShopListSuccess,
  getShopListFailure,
  getAdminShopList,
  getAdminShopListSuccess,
  getAdminShopListFailure,
  addShop,
  addShopSuccess,
  addShopFailure,
  updateShop,
  updateShopSuccess,
  updateShopFailure,
  archiveShop,
  archiveShopSuccess,
  archiveShopFailure,
  restoreShop,
  restoreShopSuccess,
  restoreShopFailure,
} from './app.action';

@Injectable()
export class AppEffects {
  private actions$ = inject(Actions);
  private cityService = inject(CityService);
  private mallService = inject(MallService);
  private shopService = inject(ShopService);
  private toastr = inject(ToastrService);

  // Load Cities
  getCityList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getCityList),
      exhaustMap(() =>
        this.cityService.getAllCities().pipe(
          map((cities) => getCityListSuccess({ cities })),
          catchError((error) => {
            this.toastr.error('Failed to load cities list', 'Error');
            return of(getCityListFailure({ error: error.message || 'Unknown error' }));
          })
        )
      )
    )
  );

  // Load Admin Cities (including inactive)
  getAdminCityList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getAdminCityList),
      exhaustMap(() =>
        this.cityService.getAllCities({ includeInactive: true }).pipe(
          map((cities) => getAdminCityListSuccess({ cities })),
          catchError((error) => {
            this.toastr.error('Failed to load admin cities list', 'Error');
            return of(getAdminCityListFailure({ error: error.message || 'Unknown error' }));
          })
        )
      )
    )
  );

  // Check City Code
  checkCityCode$ = createEffect(() =>
    this.actions$.pipe(
      ofType(checkCityName),
      exhaustMap((action) =>
        this.cityService.checkCity(action.cityCode).pipe(
          switchMap((data) => {
            if (!data.value && data.msg.length > 0) {
              return of(addCityName({ cityObj: action.newCityName }));
            } else {
              this.toastr.error('City already exists with this code!', 'Validation Error');
              return of(checkCityNameSuccess({ checkCityResponse: data }));
            }
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error checking city code', 'Error');
            return of(checkCityNameFailure({ error: err.error?.message || 'Check failed' }));
          })
        )
      )
    )
  );

  // Add City
  addCityName$ = createEffect(() =>
    this.actions$.pipe(
      ofType(addCityName),
      exhaustMap((action) =>
        this.cityService.createCity(action.cityObj).pipe(
          switchMap((data) => {
            this.toastr.success(`City "${data.name}" added successfully!`, 'Success');
            return of(addCityNameSuccess(), getCityList(), getAdminCityList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error adding city', 'Error');
            return of(addCityNameFailure({ error: err.error?.message || 'Add city failed' }));
          })
        )
      )
    )
  );

  // Update City
  updateCity$ = createEffect(() =>
    this.actions$.pipe(
      ofType(updateCity),
      exhaustMap((action) =>
        this.cityService.updateCity(action.id, action.cityObj).pipe(
          switchMap((data) => {
            this.toastr.success('City updated successfully!', 'Success');
            return of(updateCitySuccess({ city: data.data }), getCityList(), getAdminCityList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error updating city', 'Error');
            return of(updateCityFailure({ error: err.error?.message || 'Update city failed' }));
          })
        )
      )
    )
  );

  // Toggle City Active Status
  toggleCityActive$ = createEffect(() =>
    this.actions$.pipe(
      ofType(toggleCityActive),
      exhaustMap((action) =>
        this.cityService.toggleCityActive(action.id, action.isActive).pipe(
          switchMap((data) => {
            const label = data.data.isActive === false ? 'deactivated' : 'activated';
            this.toastr.success(`City "${data.data.name}" ${label}.`, 'Success');
            return of(updateCitySuccess({ city: data.data }), getCityList(), getAdminCityList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error updating city status', 'Error');
            return of(updateCityFailure({ error: err.error?.message || 'Status update failed' }));
          })
        )
      )
    )
  );

  // Load Malls
  getMallList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getMallList),
      switchMap((action) =>
        this.mallService.getAllMalls(action.cityName).pipe(
          map((malls) => getMallListSuccess({ malls })),
          catchError((error) => {
            this.toastr.error('Failed to load malls list', 'Error');
            return of(getMallListFailure({ error: error.message || 'Error loading malls' }));
          })
        )
      )
    )
  );

  // Load Admin Malls (including drafts & archived)
  getAdminMallList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getAdminMallList),
      switchMap(() =>
        this.mallService.getAllMalls(undefined, true).pipe(
          map((malls) => getAdminMallListSuccess({ malls })),
          catchError((error) => {
            this.toastr.error('Failed to load admin malls list', 'Error');
            return of(getAdminMallListFailure({ error: error.message || 'Error loading admin malls' }));
          })
        )
      )
    )
  );

  // Add Mall
  addMall$ = createEffect(() =>
    this.actions$.pipe(
      ofType(addMall),
      exhaustMap((action) =>
        this.mallService.createMall(action.formData).pipe(
          switchMap((res) => {
            this.toastr.success(`Mall "${res.name}" added successfully!`, 'Success');
            return of(addMallSuccess(), getMallList({}), getAdminMallList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error adding mall', 'Error');
            return of(addMallFailure({ error: err.error?.message || 'Add mall failed' }));
          })
        )
      )
    )
  );

  // Update Mall
  updateMall$ = createEffect(() =>
    this.actions$.pipe(
      ofType(updateMall),
      exhaustMap((action) =>
        this.mallService.updateMall(action.mallId, action.payload).pipe(
          switchMap((res) => {
            this.toastr.success(`Mall "${res.data.name}" updated successfully!`, 'Success');
            return of(updateMallSuccess({ mall: res.data }), getMallList({}), getAdminMallList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error updating mall', 'Error');
            return of(updateMallFailure({ error: err.error?.message || 'Update mall failed' }));
          })
        )
      )
    )
  );

  // Archive Mall
  archiveMall$ = createEffect(() =>
    this.actions$.pipe(
      ofType(archiveMall),
      exhaustMap((action) =>
        this.mallService.archiveMall(action.mallId).pipe(
          switchMap((res) => {
            this.toastr.success(`Mall "${res.data.name}" archived.`, 'Archived');
            return of(archiveMallSuccess({ mall: res.data }), getMallList({}), getAdminMallList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error archiving mall', 'Error');
            return of(archiveMallFailure({ error: err.error?.message || 'Archive failed' }));
          })
        )
      )
    )
  );

  // Restore Mall
  restoreMall$ = createEffect(() =>
    this.actions$.pipe(
      ofType(restoreMall),
      exhaustMap((action) =>
        this.mallService.restoreMall(action.mallId).pipe(
          switchMap((res) => {
            this.toastr.success(`Mall "${res.data.name}" restored.`, 'Restored');
            return of(restoreMallSuccess({ mall: res.data }), getMallList({}), getAdminMallList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error restoring mall', 'Error');
            return of(restoreMallFailure({ error: err.error?.message || 'Restore failed' }));
          })
        )
      )
    )
  );

  // Load Shops
  getShopList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getShopList),
      switchMap((action) =>
        this.shopService.getShops(action.filters).pipe(
          map((shops) => getShopListSuccess({ shops })),
          catchError((error) => {
            this.toastr.error('Failed to load shops list', 'Error');
            return of(getShopListFailure({ error: error.message || 'Error loading shops' }));
          })
        )
      )
    )
  );

  // Load Admin Shops (including drafts, closed, archived)
  getAdminShopList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getAdminShopList),
      switchMap(() =>
        this.shopService.getShops({ includeUnpublished: true }).pipe(
          map((shops) => getAdminShopListSuccess({ shops })),
          catchError((error) => {
            this.toastr.error('Failed to load admin shops list', 'Error');
            return of(getAdminShopListFailure({ error: error.message || 'Error loading admin shops' }));
          })
        )
      )
    )
  );

  // Add Shop
  addShop$ = createEffect(() =>
    this.actions$.pipe(
      ofType(addShop),
      exhaustMap((action) =>
        this.shopService.createShop(action.formData).pipe(
          switchMap((res) => {
            this.toastr.success(`Shop "${res.name}" added successfully!`, 'Success');
            return of(addShopSuccess(), getShopList({}), getAdminShopList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error adding shop', 'Error');
            return of(addShopFailure({ error: err.error?.message || 'Add shop failed' }));
          })
        )
      )
    )
  );

  // Update Shop
  updateShop$ = createEffect(() =>
    this.actions$.pipe(
      ofType(updateShop),
      exhaustMap((action) =>
        this.shopService.updateShop(action.shopId, action.payload).pipe(
          switchMap((res) => {
            this.toastr.success(`Outlet "${res.data.name}" updated successfully!`, 'Success');
            return of(updateShopSuccess({ shop: res.data }), getShopList({}), getAdminShopList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error updating outlet', 'Error');
            return of(updateShopFailure({ error: err.error?.message || 'Update outlet failed' }));
          })
        )
      )
    )
  );

  // Archive Shop
  archiveShop$ = createEffect(() =>
    this.actions$.pipe(
      ofType(archiveShop),
      exhaustMap((action) =>
        this.shopService.archiveShop(action.shopId).pipe(
          switchMap((res) => {
            this.toastr.success(`Outlet "${res.data.name}" archived.`, 'Archived');
            return of(archiveShopSuccess({ shop: res.data }), getShopList({}), getAdminShopList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error archiving outlet', 'Error');
            return of(archiveShopFailure({ error: err.error?.message || 'Archive failed' }));
          })
        )
      )
    )
  );

  // Restore Shop
  restoreShop$ = createEffect(() =>
    this.actions$.pipe(
      ofType(restoreShop),
      exhaustMap((action) =>
        this.shopService.restoreShop(action.shopId).pipe(
          switchMap((res) => {
            this.toastr.success(`Outlet "${res.data.name}" restored.`, 'Restored');
            return of(restoreShopSuccess({ shop: res.data }), getShopList({}), getAdminShopList());
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error restoring outlet', 'Error');
            return of(restoreShopFailure({ error: err.error?.message || 'Restore failed' }));
          })
        )
      )
    )
  );
}
