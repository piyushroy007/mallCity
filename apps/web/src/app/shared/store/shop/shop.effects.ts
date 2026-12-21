import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';
import { catchError, exhaustMap, map, switchMap, withLatestFrom } from 'rxjs/operators';
import { ShopService } from '../../../core/services/shop.service';
import {
  addShop,
  addShopFailure,
  addShopSuccess,
  archiveShop,
  archiveShopFailure,
  archiveShopSuccess,
  getAdminPagedShops,
  getAdminPagedShopsFailure,
  getAdminPagedShopsSuccess,
  getAdminShopList,
  getAdminShopListFailure,
  getAdminShopListSuccess,
  getPagedShops,
  getPagedShopsFailure,
  getPagedShopsSuccess,
  getShopList,
  getShopListFailure,
  getShopListSuccess,
  restoreShop,
  restoreShopFailure,
  restoreShopSuccess,
  updateShop,
  updateShopFailure,
  updateShopSuccess,
} from './shop.actions';
import { selectLastAdminShopsQuery, selectLastShopsQuery } from './shop.selectors';

@Injectable()
export class ShopEffects {
  private actions$ = inject(Actions);
  private store = inject(Store);
  private shopService = inject(ShopService);
  private toastr = inject(ToastrService);

  getShopList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getShopList),
      switchMap((action) =>
        this.shopService.getShops(action.filters).pipe(
          map((shops) => getShopListSuccess({ shops })),
          catchError((error) => {
            this.toastr.error('Failed to load shops list', 'Error');
            return of(getShopListFailure({ error: error.message || 'Error loading shops' }));
          }),
        ),
      ),
    ),
  );

  getPagedShops$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getPagedShops),
      switchMap((action) =>
        this.shopService.getShopsPaged(action.filters).pipe(
          map((response) => getPagedShopsSuccess({ response })),
          catchError((error) => {
            this.toastr.error('Failed to load paginated outlets', 'Error');
            return of(getPagedShopsFailure({ error: error.message || 'Error loading shops' }));
          }),
        ),
      ),
    ),
  );

  getAdminShopList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getAdminShopList),
      switchMap(() =>
        this.shopService.getShops({ includeUnpublished: true }).pipe(
          map((shops) => getAdminShopListSuccess({ shops })),
          catchError((error) => {
            this.toastr.error('Failed to load admin shops list', 'Error');
            return of(
              getAdminShopListFailure({ error: error.message || 'Error loading admin shops' }),
            );
          }),
        ),
      ),
    ),
  );

  getAdminPagedShops$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getAdminPagedShops),
      switchMap((action) =>
        this.shopService
          .getShopsPaged({ includeUnpublished: true, ...(action.filters ?? {}) })
          .pipe(
            map((response) => getAdminPagedShopsSuccess({ response })),
            catchError((error) => {
              this.toastr.error('Failed to load admin outlets page', 'Error');
              return of(
                getAdminPagedShopsFailure({
                  error: error.message || 'Error loading admin shops',
                }),
              );
            }),
          ),
      ),
    ),
  );

  addShop$ = createEffect(() =>
    this.actions$.pipe(
      ofType(addShop),
      exhaustMap((action) =>
        this.shopService.createShop(action.formData).pipe(
          withLatestFrom(
            this.store.select(selectLastAdminShopsQuery),
            this.store.select(selectLastShopsQuery),
          ),
          switchMap(([res, adminQuery, publicQuery]) => {
            this.toastr.success(`Shop "${res.name}" added successfully!`, 'Success');
            return of(
              addShopSuccess(),
              getShopList({}),
              getPagedShops({ filters: publicQuery }),
              getAdminShopList(),
              getAdminPagedShops({ filters: adminQuery }),
            );
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error adding shop', 'Error');
            return of(addShopFailure({ error: err.error?.message || 'Add shop failed' }));
          }),
        ),
      ),
    ),
  );

  updateShop$ = createEffect(() =>
    this.actions$.pipe(
      ofType(updateShop),
      exhaustMap((action) =>
        this.shopService.updateShop(action.shopId, action.payload).pipe(
          withLatestFrom(
            this.store.select(selectLastAdminShopsQuery),
            this.store.select(selectLastShopsQuery),
          ),
          switchMap(([res, adminQuery, publicQuery]) => {
            this.toastr.success(`Outlet "${res.data.name}" updated successfully!`, 'Success');
            return of(
              updateShopSuccess({ shop: res.data }),
              getShopList({}),
              getPagedShops({ filters: publicQuery }),
              getAdminShopList(),
              getAdminPagedShops({ filters: adminQuery }),
            );
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error updating outlet', 'Error');
            return of(updateShopFailure({ error: err.error?.message || 'Update outlet failed' }));
          }),
        ),
      ),
    ),
  );

  archiveShop$ = createEffect(() =>
    this.actions$.pipe(
      ofType(archiveShop),
      exhaustMap((action) =>
        this.shopService.archiveShop(action.shopId).pipe(
          withLatestFrom(
            this.store.select(selectLastAdminShopsQuery),
            this.store.select(selectLastShopsQuery),
          ),
          switchMap(([res, adminQuery, publicQuery]) => {
            this.toastr.success(`Outlet "${res.data.name}" archived.`, 'Archived');
            return of(
              archiveShopSuccess({ shop: res.data }),
              getShopList({}),
              getPagedShops({ filters: publicQuery }),
              getAdminShopList(),
              getAdminPagedShops({ filters: adminQuery }),
            );
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error archiving outlet', 'Error');
            return of(archiveShopFailure({ error: err.error?.message || 'Archive failed' }));
          }),
        ),
      ),
    ),
  );

  restoreShop$ = createEffect(() =>
    this.actions$.pipe(
      ofType(restoreShop),
      exhaustMap((action) =>
        this.shopService.restoreShop(action.shopId).pipe(
          withLatestFrom(
            this.store.select(selectLastAdminShopsQuery),
            this.store.select(selectLastShopsQuery),
          ),
          switchMap(([res, adminQuery, publicQuery]) => {
            this.toastr.success(`Outlet "${res.data.name}" restored.`, 'Restored');
            return of(
              restoreShopSuccess({ shop: res.data }),
              getShopList({}),
              getPagedShops({ filters: publicQuery }),
              getAdminShopList(),
              getAdminPagedShops({ filters: adminQuery }),
            );
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error restoring outlet', 'Error');
            return of(restoreShopFailure({ error: err.error?.message || 'Restore failed' }));
          }),
        ),
      ),
    ),
  );
}
