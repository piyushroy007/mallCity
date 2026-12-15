import { Component, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { Observable, Subscription } from 'rxjs';
import {
  AUDIENCE_CODES,
  AudienceCode,
  BrandDTO,
  buildDefaultFloors,
  CATALOG_STATUSES,
  CategoryDTO,
  CityDTO,
  CUISINE_OPTIONS,
  DatedExceptionDTO,
  HoursMode,
  MallDTO,
  MallFloorDTO,
  normalizeFloorCode,
  PaginationMetaDTO,
  ShopDTO,
  ShopOfferingDTO,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { AdminOpsService } from '../../../../core/services/admin-ops.service';
import { BrandService } from '../../../../core/services/brand.service';
import { CategoryService } from '../../../../core/services/category.service';
import { getAdminCityList } from '../../../../shared/store/city/city.actions';
import { selectAdminCities } from '../../../../shared/store/city/city.selectors';
import { getAdminMallList } from '../../../../shared/store/mall/mall.actions';
import { selectAdminMalls } from '../../../../shared/store/mall/mall.selectors';
import {
  addShop,
  addShopFailure,
  addShopSuccess,
  archiveShop,
  getAdminPagedShops,
  getAdminShopList,
  getShopList,
  restoreShop,
  updateShop,
  updateShopFailure,
  updateShopSuccess,
} from '../../../../shared/store/shop/shop.actions';
import {
  selectAdminPagedShops,
  selectAdminShopsMeta,
} from '../../../../shared/store/shop/shop.selectors';
import { AdminStorePageQuery } from '../store-list/store-list.component';

export interface OfferingDraftRow {
  categoryId: string;
  audiences: AudienceCode[];
}

@Component({
  selector: 'app-stores',
  templateUrl: './stores.component.html',
  styleUrls: ['./stores.component.scss'],
})
export class StoresComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private store = inject(Store);
  private actions$ = inject(Actions);
  private adminOps = inject(AdminOpsService);
  private categoryService = inject(CategoryService);
  private brandService = inject(BrandService);
  private toastr = inject(ToastrService);
  private subs = new Subscription();

  cities: CityDTO[] = [];
  allMalls: MallDTO[] = [];
  filteredMalls: MallDTO[] = [];
  categories: CategoryDTO[] = [];
  brands: BrandDTO[] = [];
  cuisineOptions = CUISINE_OPTIONS;
  availableFloors: MallFloorDTO[] = [];
  audienceCodes = AUDIENCE_CODES;
  statusOptions = [
    CATALOG_STATUSES.ACTIVE,
    CATALOG_STATUSES.DRAFT,
    CATALOG_STATUSES.TEMPORARILY_CLOSED,
    CATALOG_STATUSES.PERMANENTLY_CLOSED,
  ];

  shops$: Observable<ShopDTO[]> = this.store.select(selectAdminPagedShops);
  shopsMeta$: Observable<PaginationMetaDTO> = this.store.select(selectAdminShopsMeta);
  currentQuery: AdminStorePageQuery = { page: 1, limit: 10, status: 'ALL', q: '' };

  shopForm!: FormGroup;
  offeringRows: OfferingDraftRow[] = [{ categoryId: '', audiences: [] }];
  selectedFile: File | null = null;
  previewUrl: string | null = null;
  isEditMode = false;
  editingShopId: string | null = null;
  errorBanner: string | null = null;
  hoursMode: HoursMode = 'INHERIT';
  openingHours: WeekdayScheduleDTO[] = [];
  exceptions: DatedExceptionDTO[] = [];

  @Input() presetStatusFilter: {
    status: 'ALL' | 'ACTIVE' | 'DRAFT' | 'TEMPORARILY_CLOSED' | 'ARCHIVED';
    nonce: number;
  } | null = null;

  ngOnInit(): void {
    this.initForm();
    this.store.dispatch(getAdminCityList());
    this.store.dispatch(getAdminMallList());
    this.dispatchPagedShops();
    this.loadTaxonomies();

    this.subs.add(
      this.store.select(selectAdminCities).subscribe((cities) => {
        this.cities = cities || [];
      }),
    );

    this.subs.add(
      this.store.select(selectAdminMalls).subscribe((malls) => {
        this.allMalls = malls || [];
        const city = this.shopForm?.get('city')?.value;
        if (city) {
          this.filteredMalls = this.mallsForCity(city);
        }
        const mallId = this.shopForm?.get('mallId')?.value;
        if (mallId) {
          this.syncAvailableFloors(mallId);
        }
      }),
    );

    this.subs.add(
      this.actions$.pipe(ofType(addShopSuccess, updateShopSuccess)).subscribe(() => {
        this.resetForm();
      }),
    );

    this.subs.add(
      this.actions$.pipe(ofType(addShopFailure, updateShopFailure)).subscribe(({ error }) => {
        this.errorBanner = error;
      }),
    );
  }

  private loadTaxonomies(): void {
    this.categoryService.listCategories().subscribe({
      next: (list) => {
        this.categories = list || [];
      },
    });
    this.brandService.listBrands().subscribe({
      next: (list) => {
        this.brands = list || [];
      },
    });
  }

  private mallsForCity(cityName: string): MallDTO[] {
    const needle = cityName.trim().toLowerCase();
    return this.allMalls.filter((m) => m.city.trim().toLowerCase() === needle);
  }

  private syncAvailableFloors(mallId: string): void {
    const mall = this.allMalls.find((m) => (m.id || m._id) === mallId);
    if (!mall) {
      this.availableFloors = [];
      return;
    }
    this.availableFloors =
      Array.isArray(mall.floors) && mall.floors.length > 0
        ? mall.floors
        : buildDefaultFloors(mall.noOffloor || 1);
  }

  initForm(): void {
    this.shopForm = this.fb.group({
      city: ['', Validators.required],
      mallId: ['', Validators.required],
      brandId: [''],
      name: ['', Validators.required],
      shopNumber: [''],
      floorCodes: [[], Validators.required],
      zone: [''],
      contactNumber: [''],
      email: [''],
      website: [''],
      cuisineIds: [[]],
      status: [CATALOG_STATUSES.ACTIVE],
      closureReason: [''],
      reopenAt: [''],
      description: ['', Validators.required],
    });

    this.subs.add(
      this.shopForm.get('city')!.valueChanges.subscribe((cityName: string | null) => {
        this.filteredMalls = cityName ? this.mallsForCity(cityName) : [];
        this.shopForm.get('mallId')?.setValue('', { emitEvent: false });
        this.availableFloors = [];
      }),
    );

    this.subs.add(
      this.shopForm.get('mallId')!.valueChanges.subscribe((mallId: string | null) => {
        this.syncAvailableFloors(mallId || '');
        const validSet = new Set(this.availableFloors.map((f) => normalizeFloorCode(f.code)));
        const current = (this.shopForm.get('floorCodes')?.value as string[] | null) || [];
        const kept = current.map(normalizeFloorCode).filter((c) => validSet.has(c));
        if (kept.length !== current.length) {
          this.shopForm.get('floorCodes')?.setValue(kept, { emitEvent: false });
        }
      }),
    );

    this.subs.add(
      this.shopForm.get('brandId')!.valueChanges.subscribe((brandId: string | null) => {
        if (!brandId || this.isEditMode) return;
        const brand = this.brands.find((b) => (b.id || b._id) === brandId);
        if (!brand) return;
        if (!this.shopForm.get('name')?.value) {
          this.shopForm.get('name')?.setValue(brand.name);
        }
        if (
          brand.defaultCategoryIds?.length &&
          this.offeringRows.length === 1 &&
          !this.offeringRows[0].categoryId
        ) {
          this.offeringRows = brand.defaultCategoryIds.map((catId) => ({
            categoryId: catId,
            audiences: [],
          }));
        }
      }),
    );
  }

  addOfferingRow(): void {
    this.offeringRows = [...this.offeringRows, { categoryId: '', audiences: [] }];
  }

  removeOfferingRow(index: number): void {
    if (this.offeringRows.length <= 1) return;
    this.offeringRows = this.offeringRows.filter((_, i) => i !== index);
  }

  hasAudience(row: OfferingDraftRow, audience: AudienceCode): boolean {
    return row.audiences.includes(audience);
  }

  toggleAudience(rowIndex: number, audience: AudienceCode, checked: boolean): void {
    const row = this.offeringRows[rowIndex];
    if (!row) return;
    row.audiences = checked
      ? Array.from(new Set([...row.audiences, audience]))
      : row.audiences.filter((a) => a !== audience);
  }

  onEditShop(shop: ShopDTO): void {
    const id = shop.id || shop._id;
    if (!id) return;

    this.isEditMode = true;
    this.editingShopId = id;
    this.errorBanner = null;
    this.selectedFile = null;
    this.hoursMode = shop.hoursMode || 'INHERIT';
    this.openingHours = shop.openingHours ? shop.openingHours.map((d) => ({ ...d, intervals: [...d.intervals] })) : [];
    this.exceptions = shop.exceptions ? shop.exceptions.map((e) => ({ ...e })) : [];
    this.previewUrl = shop.shopImg
      ? shop.shopImg.startsWith('/uploads')
        ? `http://localhost:5000${shop.shopImg}`
        : shop.shopImg
      : null;

    const matchedMall =
      this.allMalls.find((m) => (m.id || m._id) === shop.mallId) ||
      this.allMalls.find(
        (m) =>
          m.name.trim().toLowerCase() === shop.mallName.trim().toLowerCase() &&
          m.city.trim().toLowerCase() === shop.city.trim().toLowerCase(),
      );
    const mallId = matchedMall?.id || matchedMall?._id || shop.mallId || '';

    this.filteredMalls = this.mallsForCity(shop.city);
    if (mallId) {
      this.syncAvailableFloors(mallId);
    }

    const floorCodes =
      Array.isArray(shop.floorCodes) && shop.floorCodes.length > 0
        ? shop.floorCodes.map(normalizeFloorCode)
        : shop.floorNo
          ? [normalizeFloorCode(shop.floorNo)]
          : [];

    this.shopForm.patchValue(
      {
        city: shop.city,
        mallId,
        brandId: shop.brandId || '',
        name: shop.name,
        shopNumber: shop.shopNumber || '',
        floorCodes,
        zone: shop.zone || '',
        contactNumber: shop.contact?.phone || shop.contactNumber || '',
        email: shop.contact?.email || '',
        website: shop.contact?.website || '',
        cuisineIds: shop.cuisineIds || [],
        status: shop.status || CATALOG_STATUSES.ACTIVE,
        closureReason: shop.closureReason || '',
        reopenAt: shop.reopenAt ? String(shop.reopenAt).slice(0, 10) : '',
        description: shop.description || '',
      },
      { emitEvent: false },
    );

    if (Array.isArray(shop.offerings) && shop.offerings.length > 0) {
      this.offeringRows = shop.offerings.map((o) => ({
        categoryId: o.categoryId,
        audiences: [...(o.audiences || [])],
      }));
    } else {
      const matchedCat = this.categories.find(
        (c) => c.name.toLowerCase() === (shop.shopType || '').toLowerCase(),
      );
      this.offeringRows = [{ categoryId: matchedCat?.id || matchedCat?._id || '', audiences: [] }];
    }
  }

  resetForm(): void {
    this.isEditMode = false;
    this.editingShopId = null;
    this.errorBanner = null;
    this.selectedFile = null;
    this.previewUrl = null;
    this.filteredMalls = [];
    this.availableFloors = [];
    this.hoursMode = 'INHERIT';
    this.openingHours = [];
    this.exceptions = [];
    this.offeringRows = [{ categoryId: '', audiences: [] }];
    this.shopForm.reset(
      {
        city: '',
        mallId: '',
        brandId: '',
        name: '',
        shopNumber: '',
        floorCodes: [],
        zone: '',
        contactNumber: '',
        email: '',
        website: '',
        cuisineIds: [],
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
    if (this.shopForm.invalid) {
      this.shopForm.markAllAsTouched();
      return;
    }

    const val = this.shopForm.value;
    const selectedMall = this.allMalls.find((m) => (m.id || m._id) === val.mallId);
    const floorCodes = Array.isArray(val.floorCodes)
      ? (val.floorCodes as string[]).map(normalizeFloorCode).filter(Boolean)
      : [];

    if (floorCodes.length === 0) {
      this.errorBanner = 'Select at least one floor level for this outlet.';
      return;
    }

    const offerings: ShopOfferingDTO[] = this.offeringRows
      .filter((r) => Boolean(r.categoryId))
      .map((r) => {
        const cat = this.categories.find((c) => (c.id || c._id) === r.categoryId);
        return {
          categoryId: r.categoryId,
          ...(cat?.slug ? { categorySlug: cat.slug } : {}),
          ...(cat?.name ? { categoryName: cat.name } : {}),
          audiences: r.audiences,
        };
      });

    if (offerings.length === 0) {
      this.errorBanner = 'Assign at least one category offering to this outlet.';
      return;
    }

    this.errorBanner = null;
    const contact: Record<string, string> = {};
    if (String(val.contactNumber || '').trim()) contact['phone'] = String(val.contactNumber).trim();
    if (String(val.email || '').trim()) contact['email'] = String(val.email).trim();
    if (String(val.website || '').trim()) contact['website'] = String(val.website).trim();

    const primaryCatName = offerings[0].categoryName || 'General';
    const formData = new FormData();
    formData.append('name', String(val.name || '').trim());
    formData.append('city', String(val.city || '').trim());
    formData.append('mallId', String(val.mallId || '').trim());
    if (selectedMall?.name) {
      formData.append('mallName', selectedMall.name);
    }
    if (val.brandId) {
      formData.append('brandId', String(val.brandId));
    } else if (this.isEditMode) {
      formData.append('brandId', '');
    }
    if (String(val.shopNumber || '').trim()) {
      formData.append('shopNumber', String(val.shopNumber).trim());
    } else if (this.isEditMode) {
      formData.append('shopNumber', '');
    }
    if (String(val.zone || '').trim()) {
      formData.append('zone', String(val.zone).trim());
    } else if (this.isEditMode) {
      formData.append('zone', '');
    }
    formData.append('floorCodes', JSON.stringify(floorCodes));
    formData.append('floorNo', floorCodes[0]);
    formData.append('offerings', JSON.stringify(offerings));
    formData.append('cuisineIds', JSON.stringify(Array.isArray(val.cuisineIds) ? val.cuisineIds : []));
    formData.append('shopType', primaryCatName);
    if (contact['phone'] || this.isEditMode) {
      formData.append('contactNumber', contact['phone'] || '');
    }
    if (Object.keys(contact).length > 0 || this.isEditMode) {
      formData.append('contact', JSON.stringify(contact));
    }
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
    formData.append('hoursMode', this.hoursMode);
    formData.append('openingHours', JSON.stringify(this.hoursMode === 'OVERRIDE' ? this.openingHours : []));
    formData.append('exceptions', JSON.stringify(this.exceptions || []));

    if (this.selectedFile) {
      formData.append('shopImg', this.selectedFile);
    }

    if (this.isEditMode && this.editingShopId) {
      this.store.dispatch(updateShop({ shopId: this.editingShopId, payload: formData }));
    } else {
      this.store.dispatch(addShop({ formData }));
    }
  }

  onArchiveShop(shop: ShopDTO): void {
    const id = shop.id || shop._id;
    if (!id) return;
    if (this.editingShopId === id) {
      this.resetForm();
    }
    this.store.dispatch(archiveShop({ shopId: id }));
  }

  onRestoreShop(shop: ShopDTO): void {
    const id = shop.id || shop._id;
    if (!id) return;
    this.store.dispatch(restoreShop({ shopId: id }));
  }

  onPublishShop(shop: ShopDTO): void {
    const id = shop.id || shop._id;
    if (!id) return;
    const hasFloors = Boolean((shop.floorCodes && shop.floorCodes.length > 0) || shop.floorNo);
    const hasOfferings = Boolean((shop.offerings && shop.offerings.length > 0) || (shop.shopType && shop.shopType !== 'General'));
    if (!hasFloors || !hasOfferings || !shop.description?.trim()) {
      this.errorBanner = `Cannot publish "${shop.name}" until floors, offerings, and description are complete.`;
      return;
    }
    this.errorBanner = null;
    this.store.dispatch(
      updateShop({
        shopId: id,
        payload: { status: CATALOG_STATUSES.ACTIVE },
      }),
    );
  }

  onReopenShop(shop: ShopDTO): void {
    const id = shop.id || shop._id;
    if (!id) return;
    this.store.dispatch(
      updateShop({
        shopId: id,
        payload: {
          status: CATALOG_STATUSES.ACTIVE,
          closureReason: null,
          reopenAt: null,
        },
      }),
    );
  }

  onQueryChange(query: AdminStorePageQuery): void {
    this.currentQuery = query;
    this.dispatchPagedShops();
  }

  private dispatchPagedShops(): void {
    this.store.dispatch(
      getAdminPagedShops({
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

  onVerifyShop(event: { shop: ShopDTO; source: string }): void {
    const id = event.shop.id || event.shop._id;
    if (!id) return;
    this.adminOps.verifyEntity('Shop', id, event.source).subscribe({
      next: () => {
        this.toastr.success(`Verified "${event.shop.name}" via ${event.source}.`, 'Verified');
        this.store.dispatch(getAdminShopList());
        this.dispatchPagedShops();
        this.store.dispatch(getShopList({}));
      },
      error: (err) => {
        this.errorBanner = err.error?.message || 'Failed to verify outlet';
      },
    });
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
