import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';
import { catchError, exhaustMap, map, switchMap } from 'rxjs/operators';
import { CityService } from '../../../core/services/city.service';
import {
  addCityName,
  addCityNameFailure,
  addCityNameSuccess,
  checkCityName,
  checkCityNameFailure,
  checkCityNameSuccess,
  getAdminCityList,
  getAdminCityListFailure,
  getAdminCityListSuccess,
  getCityList,
  getCityListFailure,
  getCityListSuccess,
  toggleCityActive,
  updateCity,
  updateCityFailure,
  updateCitySuccess,
} from './city.actions';

@Injectable()
export class CityEffects {
  private actions$ = inject(Actions);
  private cityService = inject(CityService);
  private toastr = inject(ToastrService);

  getCityList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getCityList),
      exhaustMap(() =>
        this.cityService.getAllCities().pipe(
          map((cities) => getCityListSuccess({ cities })),
          catchError((error) => {
            this.toastr.error('Failed to load cities list', 'Error');
            return of(getCityListFailure({ error: error.message || 'Unknown error' }));
          }),
        ),
      ),
    ),
  );

  getAdminCityList$ = createEffect(() =>
    this.actions$.pipe(
      ofType(getAdminCityList),
      exhaustMap(() =>
        this.cityService.getAllCities({ includeInactive: true }).pipe(
          map((cities) => getAdminCityListSuccess({ cities })),
          catchError((error) => {
            this.toastr.error('Failed to load admin cities list', 'Error');
            return of(getAdminCityListFailure({ error: error.message || 'Unknown error' }));
          }),
        ),
      ),
    ),
  );

  checkCityCode$ = createEffect(() =>
    this.actions$.pipe(
      ofType(checkCityName),
      exhaustMap((action) =>
        this.cityService.checkCity(action.cityCode).pipe(
          switchMap((data) => {
            if (!data.value && data.msg.length > 0) {
              return of(addCityName({ cityObj: action.newCityName }));
            }
            this.toastr.error('City already exists with this code!', 'Validation Error');
            return of(checkCityNameSuccess({ checkCityResponse: data }));
          }),
          catchError((err) => {
            this.toastr.error(err.error?.message || 'Error checking city code', 'Error');
            return of(checkCityNameFailure({ error: err.error?.message || 'Check failed' }));
          }),
        ),
      ),
    ),
  );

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
          }),
        ),
      ),
    ),
  );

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
          }),
        ),
      ),
    ),
  );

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
          }),
        ),
      ),
    ),
  );
}
