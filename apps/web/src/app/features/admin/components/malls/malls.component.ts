import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { Observable, Subscription } from 'rxjs';
import {
  CATALOG_STATUSES,
  CityDTO,
  DatedExceptionDTO,
  formatAddressSummary,
  MallDTO,
  PaginationMetaDTO,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { AdminOpsService } from '../../../../core/services/admin-ops.service';
import { STATES } from '../../constant/stateList.constant';
import { getAdminCityList } from '../../../../shared/store/city/city.actions';
import { selectAdminCities } from '../../../../shared/store/city/city.selectors';
import {
  addMall,
  addMallSuccess,
  archiveMall,
  getAdminMallList,
  getAdminPagedMalls,
  getMallList,
  restoreMall,
  updateMall,
  updateMallSuccess,
} from '../../../../shared/store/mall/mall.actions';
import {
  selectAdminMallsMeta,
  selectAdminPagedMalls,
} from '../../../../shared/store/mall/mall.selectors';
import { AdminListPageQuery } from '../mall-list/mall-list.component';

@Component({
  selector: 'app-malls',
  templateUrl: './malls.component.html',
  styleUrls: ['./malls.component.scss'],
})
export class MallsComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private store = inject(Store);
  private actions$ = inject(Actions);
  private adminOps = inject(AdminOpsService);
  private toastr = inject(ToastrService);
  private subs = new Subscription();

  states = STATES;
  allCities: CityDTO[] = [];
  filteredCities: CityDTO[] = [];
  statusOptions = [
    CATALOG_STATUSES.ACTIVE,
    CATALOG_STATUSES.DRAFT,
    CATALOG_STATUSES.TEMPORARILY_CLOSED,
    CATALOG_STATUSES.PERMANENTLY_CLOSED,
  ];
  venueTypes = ['MALL', 'SHOPPING_COMPLEX', 'HIGH_STREET', 'MARKET'];
  coverageOptions = ['unknown', 'partial', 'verified'];

  malls$: Observable<MallDTO[]> = this.store.select(selectAdminPagedMalls);
  mallsMeta$: Observable<PaginationMetaDTO> = this.store.select(selectAdminMallsMeta);
  currentQuery: AdminListPageQuery = { page: 1, limit: 10, status: 'ALL', q: '' };

  mallForm!: FormGroup;
  selectedFile: File | null = null;
  previewUrl: string | null = null;
  isEditMode = false;
  editingMallId: string | null = null;
  editingHasCustomFloors = false;
  openingHours: WeekdayScheduleDTO[] = [];
  exceptions: DatedExceptionDTO[] = [];

  @Input() presetStatusFilter: {
    status: 'ALL' | 'ACTIVE' | 'DRAFT' | 'TEMPORARILY_CLOSED' | 'ARCHIVED';
    nonce: number;
  } | null = null;
  @Output() manageFloors = new EventEmitter<MallDTO>();

  ngOnInit(): void {
    this.initForm();
    this.store.dispatch(getAdminCityList());
    this.store.dispatch(getAdminMallList());
    this.dispatchPagedMalls();

    this.subs.add(
      this.store.select(selectAdminCities).subscribe((cities) => {
        this.allCities = cities || [];
        const currentState = this.mallForm?.get('selectedState')?.value;
        if (currentState) {
          this.filteredCities = this.filterCitiesForState(currentState);
        }
      }),
    );

    this.subs.add(
      this.actions$.pipe(ofType(addMallSuccess, updateMallSuccess)).subscribe(() => {
        this.resetForm();
      }),
    );
  }

  private filterCitiesForState(state: string): CityDTO[] {
    const target = state.trim().toLowerCase();
    return this.allCities.filter((c) => c.state.trim().toLowerCase() === target);
  }

  initForm(): void {
    this.mallForm = this.fb.group({
      selectedState: ['', Validators.required],
      selectedCity: ['', Validators.required],
      mallName: ['', Validators.required],
      floorNumber: ['', [Validators.required, Validators.min(1)]],
      street: ['', Validators.required],
      locality: [''],
      postalCode: [''],
      phone: [''],
      website: [''],
      venueType: ['MALL'],
      coverage: ['partial'],
      status: [CATALOG_STATUSES.ACTIVE],
      closureReason: [''],
      reopenAt: [''],
      description: ['', Validators.required],
    });

    this.subs.add(
      this.mallForm.get('selectedState')!.valueChanges.subscribe((state: string | null) => {
        this.filteredCities = state ? this.filterCitiesForState(state) : [];
        this.mallForm.get('selectedCity')?.setValue('');
      }),
    );
  }

  onEditMall(mall: MallDTO): void {
    const id = mall.id || mall._id;
    if (!id) return;

    this.isEditMode = true;
    this.editingMallId = id;
    this.editingHasCustomFloors = Boolean(mall.floors && mall.floors.length > 0);
    this.openingHours = mall.openingHours ? mall.openingHours.map((d) => ({ ...d, intervals: [...d.intervals] })) : [];
    this.exceptions = mall.exceptions ? mall.exceptions.map((e) => ({ ...e })) : [];
    this.selectedFile = null;
    this.previewUrl = mall.mallImg
      ? mall.mallImg.startsWith('/uploads')
        ? `http://localhost:5000${mall.mallImg}`
        : mall.mallImg
      : null;

    const matchedCity =
      this.allCities.find((c) => (c.id || c._id) === mall.cityId) ||
      this.allCities.find((c) => c.name.trim().toLowerCase() === mall.city.trim().toLowerCase());

    const stateValue = matchedCity?.state || '';
    if (stateValue) {
      this.filteredCities = this.filterCitiesForState(stateValue);
    }

    this.mallForm.patchValue(
      {
        selectedState: stateValue,
        selectedCity: matchedCity?.name || mall.city,
        mallName: mall.name,
        floorNumber: mall.noOffloor || mall.floors?.length || 1,
        street: mall.addressDetails?.street || mall.address || '',
        locality: mall.addressDetails?.locality || '',
        postalCode: mall.addressDetails?.postalCode || '',
        phone: mall.contact?.phone || '',
        website: mall.website || mall.contact?.website || '',
        venueType: mall.venueType || 'MALL',
        coverage: mall.coverage || 'partial',
        status: mall.status || CATALOG_STATUSES.ACTIVE,
        closureReason: mall.closureReason || '',
        reopenAt: mall.reopenAt ? String(mall.reopenAt).slice(0, 10) : '',
        description: mall.description || '',
      },
      { emitEvent: false },
    );
  }

  onManageFloors(mall: MallDTO): void {
    this.manageFloors.emit(mall);
  }

  onArchiveToggle(mall: MallDTO): void {
    const id = mall.id || mall._id;
    if (!id) return;
    if (mall.status === CATALOG_STATUSES.ARCHIVED) {
      this.store.dispatch(restoreMall({ mallId: id }));
    } else {
      this.store.dispatch(archiveMall({ mallId: id }));
    }
  }

  onReopenMall(mall: MallDTO): void {
    const id = mall.id || mall._id;
    if (!id) return;
    this.store.dispatch(
      updateMall({
        mallId: id,
        payload: {
          status: CATALOG_STATUSES.ACTIVE,
          closureReason: null,
          reopenAt: null,
        },
      }),
    );
  }

  onPublishMall(mall: MallDTO): void {
    const id = mall.id || mall._id;
    if (!id) return;
    this.store.dispatch(
      updateMall({
        mallId: id,
        payload: { status: CATALOG_STATUSES.ACTIVE },
      }),
    );
  }

  onQueryChange(query: AdminListPageQuery): void {
    this.currentQuery = query;
    this.dispatchPagedMalls();
  }

  private dispatchPagedMalls(): void {
    this.store.dispatch(
      getAdminPagedMalls({
        filters: {
          includeUnpublished: true,
          page: this.currentQuery.page,
          limit: this.currentQuery.limit,
          ...(this.currentQuery.status !== 'ALL' ? { status: this.currentQuery.status } : {}),
          ...(this.currentQuery.q ? { q: this.currentQuery.q } : {}),
        },
      }),
    );
  }

  onVerifyMall(event: { mall: MallDTO; source: string }): void {
    const id = event.mall.id || event.mall._id;
    if (!id) return;
    this.adminOps.verifyEntity('Mall', id, event.source).subscribe({
      next: () => {
        this.toastr.success(`Verified "${event.mall.name}" via ${event.source}.`, 'Verified');
        this.store.dispatch(getAdminMallList());
        this.dispatchPagedMalls();
        this.store.dispatch(getMallList({}));
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Verification failed', 'Error');
      },
    });
  }

  resetForm(): void {
    this.isEditMode = false;
    this.editingMallId = null;
    this.editingHasCustomFloors = false;
    this.openingHours = [];
    this.exceptions = [];
    this.selectedFile = null;
    this.previewUrl = null;
    this.filteredCities = [];
    this.mallForm.reset(
      {
        selectedState: '',
        selectedCity: '',
        mallName: '',
        floorNumber: '',
        street: '',
        locality: '',
        postalCode: '',
        phone: '',
        website: '',
        venueType: 'MALL',
        coverage: 'partial',
        status: CATALOG_STATUSES.ACTIVE,
        closureReason: '',
        reopenAt: '',
        description: '',
      },
      { emitEvent: false },
    );
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        this.toastr.error('Please choose a valid image file', 'Unsupported File');
        return;
      }

      const maxBytes = 15 * 1024 * 1024;
      if (file.size > maxBytes) {
        this.toastr.error('Image size exceeds 15MB. Please select a smaller photo.', 'File Too Large');
        if (input) input.value = '';
        this.selectedFile = null;
        this.previewUrl = null;
        return;
      }

      this.selectedFile = file;
      const reader = new FileReader();
      reader.onload = () => {
        this.previewUrl = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  onSubmit(): void {
    if (this.mallForm.invalid) {
      this.mallForm.markAllAsTouched();
      return;
    }

    const val = this.mallForm.value;
    const cityObj = this.allCities.find(
      (c) => c.name.trim().toLowerCase() === String(val.selectedCity || '').trim().toLowerCase(),
    );
    const addressDetails = {
      street: String(val.street || '').trim(),
      ...(String(val.locality || '').trim() ? { locality: String(val.locality).trim() } : {}),
      ...(String(val.postalCode || '').trim() ? { postalCode: String(val.postalCode).trim() } : {}),
    };
    const formattedAddress = formatAddressSummary(addressDetails);

    const contact: Record<string, string> = {};
    if (String(val.phone || '').trim()) contact['phone'] = String(val.phone).trim();
    if (String(val.website || '').trim()) contact['website'] = String(val.website).trim();

    const formData = new FormData();
    formData.append('name', String(val.mallName || '').trim());
    if (cityObj?.id || cityObj?._id) {
      formData.append('cityId', cityObj.id || cityObj._id || '');
    }
    formData.append('city', String(val.selectedCity || '').trim());
    if (cityObj?.cityCode) {
      formData.append('cityCode', String(cityObj.cityCode));
    }
    if (!this.isEditMode || !this.editingHasCustomFloors) {
      formData.append('noOffloor', String(val.floorNumber));
    }
    formData.append('address', formattedAddress);
    formData.append('addressDetails', JSON.stringify(addressDetails));
    if (Object.keys(contact).length > 0) {
      formData.append('contact', JSON.stringify(contact));
    }
    if (contact['website']) {
      formData.append('website', contact['website']);
    }
    formData.append('venueType', String(val.venueType || 'MALL'));
    formData.append('coverage', String(val.coverage || 'partial'));
    formData.append('status', String(val.status || CATALOG_STATUSES.ACTIVE));
    if (val.status === CATALOG_STATUSES.TEMPORARILY_CLOSED) {
      if (String(val.closureReason || '').trim()) {
        formData.append('closureReason', String(val.closureReason).trim());
      }
      if (val.reopenAt) {
        formData.append('reopenAt', String(val.reopenAt));
      }
    } else if (this.isEditMode) {
      formData.append('closureReason', '');
    }
    formData.append('description', String(val.description || '').trim());
    formData.append('openingHours', JSON.stringify(this.openingHours || []));
    formData.append('exceptions', JSON.stringify(this.exceptions || []));

    if (this.selectedFile) {
      formData.append('mallImg', this.selectedFile);
    }

    if (this.isEditMode && this.editingMallId) {
      this.store.dispatch(updateMall({ mallId: this.editingMallId, payload: formData }));
    } else {
      this.store.dispatch(addMall({ formData }));
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
