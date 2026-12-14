import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { Observable, Subscription } from 'rxjs';
import { CityDTO, CreateCityDTO, isValidIanaTimezone } from '@mallcity/shared';
import { STATES } from '../../constant/stateList.constant';
import {
  addCityName,
  addCityNameSuccess,
  getAdminCityList,
  toggleCityActive,
  updateCity,
  updateCitySuccess,
} from '../../../../shared/store/city/city.actions';
import { selectAdminCities } from '../../../../shared/store/city/city.selectors';

function timezoneValidator(control: AbstractControl): ValidationErrors | null {
  const val = typeof control.value === 'string' ? control.value.trim() : '';
  if (!val) return null;
  return isValidIanaTimezone(val) ? null : { invalidTimezone: true };
}

@Component({
  selector: 'app-add-city',
  templateUrl: './add-city.component.html',
  styleUrls: ['./add-city.component.scss'],
})
export class AddCityComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private store = inject(Store);
  private actions$ = inject(Actions);
  private subs = new Subscription();

  states = STATES;
  filteredStates: readonly string[] = STATES;
  cityForm!: FormGroup;
  isEditMode = false;
  selectedCityId: string | null = null;

  cities$: Observable<CityDTO[]> = this.store.select(selectAdminCities);

  ngOnInit(): void {
    this.initForm();
    this.store.dispatch(getAdminCityList());
    this.subs.add(
      this.actions$.pipe(ofType(addCityNameSuccess, updateCitySuccess)).subscribe(() => {
        this.resetForm();
      }),
    );
  }

  initForm(): void {
    this.cityForm = this.fb.group({
      countryCode: ['IN', [Validators.required, Validators.minLength(2), Validators.maxLength(2)]],
      state: ['', Validators.required],
      name: ['', Validators.required],
      displayName: [''],
      aliasesText: [''],
      slug: [''],
      cityCode: ['', [Validators.required, Validators.min(1)]],
      timezone: ['Asia/Kolkata', [Validators.required, timezoneValidator]],
      isActive: [true],
    });

    this.subs.add(
      this.cityForm.get('state')!.valueChanges.subscribe((value: string | null) => {
        const needle = (value || '').trim().toLowerCase();
        this.filteredStates = needle
          ? this.states.filter((s) => s.toLowerCase().includes(needle))
          : this.states;
      }),
    );
  }

  onEditCity(city: CityDTO): void {
    this.isEditMode = true;
    this.selectedCityId = city.id || city._id || null;
    this.cityForm.patchValue({
      countryCode: city.countryCode || 'IN',
      state: city.state,
      name: city.name,
      displayName: city.displayName || '',
      aliasesText: (city.aliases || []).join(', '),
      slug: city.slug || '',
      cityCode: city.cityCode,
      timezone: city.timezone || 'Asia/Kolkata',
      isActive: city.isActive !== false,
    });
  }

  onToggleCityActive(city: CityDTO): void {
    const id = city.id || city._id;
    if (!id) return;
    this.store.dispatch(toggleCityActive({ id, isActive: city.isActive === false }));
  }

  resetForm(): void {
    this.isEditMode = false;
    this.selectedCityId = null;
    this.cityForm.reset({
      countryCode: 'IN',
      state: '',
      name: '',
      displayName: '',
      aliasesText: '',
      slug: '',
      cityCode: '',
      timezone: 'Asia/Kolkata',
      isActive: true,
    });
  }

  onSubmit(): void {
    if (this.cityForm.invalid) {
      this.cityForm.markAllAsTouched();
      return;
    }

    const val = this.cityForm.value;
    const aliases = String(val.aliasesText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const cityData: CreateCityDTO = {
      countryCode: String(val.countryCode || 'IN').trim().toUpperCase(),
      state: String(val.state || '').trim(),
      name: String(val.name || '').trim(),
      cityCode: Number(val.cityCode),
      timezone: String(val.timezone || 'Asia/Kolkata').trim(),
      isActive: Boolean(val.isActive),
      ...(String(val.displayName || '').trim()
        ? { displayName: String(val.displayName).trim() }
        : {}),
      ...(String(val.slug || '').trim() ? { slug: String(val.slug).trim() } : {}),
      ...(aliases.length ? { aliases } : {}),
    };

    if (this.isEditMode && this.selectedCityId) {
      this.store.dispatch(
        updateCity({
          id: this.selectedCityId,
          cityObj: cityData,
        }),
      );
    } else {
      this.store.dispatch(addCityName({ cityObj: cityData }));
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
