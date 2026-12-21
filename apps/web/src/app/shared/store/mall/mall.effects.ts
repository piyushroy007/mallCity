import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';
import { catchError, exhaustMap, map, switchMap, withLatestFrom } from 'rxjs/operators';
import { MallService } from '../../../core/services/mall.service';
import {
  addMall,
  addMallFailure,
  addMallSuccess,
  archiveMall,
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
  restoreMall,
  restoreMallFailure,
  restoreMallSuccess,
  updateMall,
  updateMallFailure,
  updateMallSuccess,
} from './mall.actions';
import { selectLastAdminMallsQuery, selectLastMallsQuery } from './mall.selectors';

@Injectable()
export class MallEffects {
  private actions$ = inject(Actions);
  private store = inject(Store);
  private mallService = inject(MallService);
  private toastr = inject(ToastrService);

  getMallList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getMallList),
      switchMap((action) =>
        this.mallService.getAllMalls(action.cityName).pipe(
          map((malls) => getMallListSuccess({ malls })),
          catchError((error) => {
            this.toastr.error('Failed to load malls list', 'Error');
            return of(getMallListFailure({ error: error.message || 'Error loading malls' }));
          }),
        ),
      ),
    ),
  );

  getPagedMalls$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getPagedMalls),
      switchMap((action) =>
        this.mallService.getMallsPaged(action.filters).pipe(
          map((response) => getPagedMallsSuccess({ response })),
          catchError((error) => {
            this.toastr.error('Failed to load paginated malls list', 'Error');
            return of(getPagedMallsFailure({ error: error.message || 'Error loading malls' }));
          }),
        ),
      ),
    ),
  );

  getAdminMallList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getAdminMallList),
      switchMap(() =>
        this.mallService.getAllMalls(undefined, true).pipe(
          map((malls) => getAdminMallListSuccess({ malls })),
          catchError((error) => {
            this.toastr.error('Failed to load admin malls list', 'Error');
            return of(
              getAdminMallListFailure({ error: error.message || 'Error loading admin malls' }),
            );
          }),
        ),
      ),
    ),
  );

  getAdminPagedMalls$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getAdminPagedMalls),
      switchMap((action) =>
        this.mallService
          .getMallsPaged({ includeUnpublished: true, ...(action.filters ?? {}) })
          .pipe(
            map((response) => getAdminPagedMallsSuccess({ response })),
            catchError((error) => {
              this.toastr.error('Failed to load admin malls page', 'Error');
              return of(
                getAdminPagedMallsFailure({
                  error: error.message || 'Error loading admin malls',
                }),
              );
            }),
          ),
      ),
    ),
  );

  addMall$ = createEffect(() =>
    this.actions$.pipe(
      ofType(addMall),
      exhaustMap((action) =>
        this.mallService.createMall(action.formData).pipe(
          withLatestFrom(
            this.store.select(selectLastAdminMallsQuery),
            this.store.select(selectLastMallsQuery),
          ),
          switchMap(([res, adminQuery, publicQuery]) => {
            this.toastr.success(`Mall "${res.name}" added successfully!`, 'Success');
            return of(
              addMallSuccess(),
              getMallList({}),
              getPagedMalls({ filters: publicQuery }),
              getAdminMallList(),
              getAdminPagedMalls({ filters: adminQuery }),
            );
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error adding mall', 'Error');
            return of(addMallFailure({ error: err.error?.message || 'Add mall failed' }));
          }),
        ),
      ),
    ),
  );

  updateMall$ = createEffect(() =>
    this.actions$.pipe(
      ofType(updateMall),
      exhaustMap((action) =>
        this.mallService.updateMall(action.mallId, action.payload).pipe(
          withLatestFrom(
            this.store.select(selectLastAdminMallsQuery),
            this.store.select(selectLastMallsQuery),
          ),
          switchMap(([res, adminQuery, publicQuery]) => {
            this.toastr.success(`Mall "${res.data.name}" updated successfully!`, 'Success');
            return of(
              updateMallSuccess({ mall: res.data }),
              getMallList({}),
              getPagedMalls({ filters: publicQuery }),
              getAdminMallList(),
              getAdminPagedMalls({ filters: adminQuery }),
            );
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error updating mall', 'Error');
            return of(updateMallFailure({ error: err.error?.message || 'Update mall failed' }));
          }),
        ),
      ),
    ),
  );

  archiveMall$ = createEffect(() =>
    this.actions$.pipe(
      ofType(archiveMall),
      exhaustMap((action) =>
        this.mallService.archiveMall(action.mallId).pipe(
          withLatestFrom(
            this.store.select(selectLastAdminMallsQuery),
            this.store.select(selectLastMallsQuery),
          ),
          switchMap(([res, adminQuery, publicQuery]) => {
            this.toastr.success(`Mall "${res.data.name}" archived.`, 'Archived');
            return of(
              archiveMallSuccess({ mall: res.data }),
              getMallList({}),
              getPagedMalls({ filters: publicQuery }),
              getAdminMallList(),
              getAdminPagedMalls({ filters: adminQuery }),
            );
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error archiving mall', 'Error');
            return of(archiveMallFailure({ error: err.error?.message || 'Archive failed' }));
          }),
        ),
      ),
    ),
  );

  restoreMall$ = createEffect(() =>
    this.actions$.pipe(
      ofType(restoreMall),
      exhaustMap((action) =>
        this.mallService.restoreMall(action.mallId).pipe(
          withLatestFrom(
            this.store.select(selectLastAdminMallsQuery),
            this.store.select(selectLastMallsQuery),
          ),
          switchMap(([res, adminQuery, publicQuery]) => {
            this.toastr.success(`Mall "${res.data.name}" restored.`, 'Restored');
            return of(
              restoreMallSuccess({ mall: res.data }),
              getMallList({}),
              getPagedMalls({ filters: publicQuery }),
              getAdminMallList(),
              getAdminPagedMalls({ filters: adminQuery }),
            );
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error restoring mall', 'Error');
            return of(restoreMallFailure({ error: err.error?.message || 'Restore failed' }));
          }),
        ),
      ),
    ),
  );
}
