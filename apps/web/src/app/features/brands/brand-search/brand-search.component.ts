import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Subscription, catchError, of } from 'rxjs';
import {
  BrandBranchDTO,
  BrandDTO,
  BreadcrumbItemDTO,
  buildCityBrandCanonicalPath,
  buildCityCanonicalPath,
  CityBrandBranchesResponseDTO,
  CityDTO,
  formatOpeningStatusLabel,
  normalizeCityText,
  normalizeSlug,
  ShopDTO,
} from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { BrandService } from '../../../core/services/brand.service';
import { SeoService } from '../../../core/services/seo.service';
import { getCityList } from '../../../shared/store/city/city.actions';
import { selectCities } from '../../../shared/store/city/city.selectors';

@Component({
  selector: 'app-brand-search',
  templateUrl: './brand-search.component.html',
  styleUrls: ['./brand-search.component.scss'],
})
export class BrandSearchComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private store = inject(Store);
  private brandService = inject(BrandService);
  private seo = inject(SeoService);
  private toastr = inject(ToastrService);
  private subs = new Subscription();

  breadcrumbs: BreadcrumbItemDTO[] = [
    { name: 'Home', path: '/' },
    { name: 'Brands', path: '/brands' },
  ];

  cities: CityDTO[] = [];
  selectedCityId = '';
  selectedCityName = '';

  brands: BrandDTO[] = [];
  searchDraft = '';
  brandSlug = '';

  brandDetail: BrandDTO | null = null;
  cityDetail: CityDTO | null = null;
  branches: BrandBranchDTO[] = [];

  loadingBrands = true;
  loadingBranches = false;
  notFoundBrand = false;
  errorBanner: string | null = null;
  copiedLink = false;

  private pendingCityParam = '';

  ngOnInit(): void {
    this.store.dispatch(getCityList());

    this.subs.add(
      this.store.select(selectCities).subscribe((cities) => {
        this.cities = cities || [];
        if (this.cities.length > 0) {
          this.syncSelectedCity(this.pendingCityParam || this.selectedCityId || this.selectedCityName);
        }
      }),
    );

    this.subs.add(
      this.brandService
        .listBrands()
        .pipe(catchError(() => of([] as BrandDTO[])))
        .subscribe((brands) => {
          this.brands = brands || [];
          this.loadingBrands = false;
        }),
    );

    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        const nextSlug = params.get('brandSlug') || '';
        const queryCity = this.route.snapshot.queryParamMap.get('city') || '';
        const queryQ = this.route.snapshot.queryParamMap.get('q') || '';
        this.pendingCityParam = queryCity;
        this.brandSlug = nextSlug;
        if (nextSlug) {
          this.searchDraft = nextSlug;
        } else if (queryQ) {
          this.searchDraft = queryQ;
        }
        if (this.cities.length > 0) {
          this.syncSelectedCity(queryCity);
        } else {
          this.tryLoadBranches();
        }
      }),
    );

    this.subs.add(
      this.route.queryParamMap.subscribe((qp) => {
        const queryCity = qp.get('city') || '';
        this.pendingCityParam = queryCity;
        if (this.cities.length > 0 && queryCity) {
          this.syncSelectedCity(queryCity);
        }
      }),
    );
  }

  private syncSelectedCity(candidate: string): void {
    const clean = normalizeCityText(candidate);
    const matched =
      this.cities.find(
        (c) =>
          (c.id || c._id) === candidate ||
          normalizeSlug(c.slug || c.name) === normalizeSlug(candidate) ||
          normalizeCityText(c.name) === clean ||
          (c.aliases || []).some((a) => normalizeCityText(a) === clean),
      ) ??
      this.cities.find((c) => normalizeCityText(c.name).includes('gurugram')) ??
      this.cities[0];

    if (!matched) return;
    const nextId = matched.id || matched._id || matched.slug || matched.name;
    const changed = nextId !== this.selectedCityId;
    this.selectedCityId = nextId;
    this.selectedCityName = matched.displayName || matched.name;
    if (changed || this.brandSlug) {
      this.tryLoadBranches();
    }
  }

  get filteredBrandOptions(): BrandDTO[] {
    const q = normalizeCityText(this.searchDraft);
    if (!q) return this.brands;
    return this.brands.filter(
      (b) =>
        normalizeCityText(b.name).includes(q) ||
        normalizeSlug(b.slug).includes(normalizeSlug(q)) ||
        (b.aliases || []).some((a) => normalizeCityText(a).includes(q)),
    );
  }

  selectCity(cityId: string): void {
    const matched = this.cities.find((c) => (c.id || c._id || c.name) === cityId);
    if (!matched) return;
    this.selectedCityId = matched.id || matched._id || matched.slug || matched.name;
    this.selectedCityName = matched.displayName || matched.name;
    this.router.navigate(this.brandSlug ? ['/brands', this.brandSlug] : ['/brands'], {
      queryParams: { city: matched.slug || matched.name },
    });
  }

  searchBrand(term: string): void {
    const trimmed = term.trim();
    if (!trimmed) {
      this.brandSlug = '';
      this.brandDetail = null;
      this.branches = [];
      this.notFoundBrand = false;
      this.router.navigate(['/brands'], {
        queryParams: this.selectedCitySlugOrName ? { city: this.selectedCitySlugOrName } : undefined,
      });
      return;
    }

    const clean = normalizeCityText(trimmed);
    const matched = this.brands.find(
      (b) =>
        normalizeSlug(b.slug) === normalizeSlug(trimmed) ||
        normalizeCityText(b.name) === clean ||
        (b.aliases || []).some((a) => normalizeCityText(a) === clean),
    );
    const targetSlug = matched?.slug || normalizeSlug(trimmed);
    this.router.navigate(['/brands', targetSlug], {
      queryParams: this.selectedCitySlugOrName ? { city: this.selectedCitySlugOrName } : undefined,
    });
  }

  chooseBrand(brand: BrandDTO): void {
    this.searchDraft = brand.name;
    this.router.navigate(['/brands', brand.slug], {
      queryParams: this.selectedCitySlugOrName ? { city: this.selectedCitySlugOrName } : undefined,
    });
  }

  get selectedCitySlugOrName(): string {
    const matched = this.cities.find((c) => (c.id || c._id || c.slug || c.name) === this.selectedCityId);
    return matched?.slug || matched?.name || '';
  }

  tryLoadBranches(): void {
    if (!this.brandSlug || !this.selectedCityId) {
      this.branches = [];
      this.brandDetail = null;
      this.breadcrumbs = [
        { name: 'Home', path: '/' },
        { name: 'Brands', path: '/brands' },
      ];
      this.seo.updatePageSeo({
        title: 'Retail Brands Directory | MallCity',
        description: 'Browse verified brands across shopping malls in your city on MallCity.',
        canonicalPath: '/brands',
        robots: 'index, follow',
        breadcrumbs: this.breadcrumbs,
      });
      return;
    }

    this.loadingBranches = true;
    this.notFoundBrand = false;
    this.errorBanner = null;
    this.copiedLink = false;

    this.brandService.getCityBrandBranches(this.selectedCityId, this.brandSlug).subscribe({
      next: (res: CityBrandBranchesResponseDTO) => {
        this.loadingBranches = false;
        this.cityDetail = res.city;
        this.brandDetail = res.brand;
        this.branches = res.branches || [];
        if (res.brand?.name) {
          this.searchDraft = res.brand.name;
        }
        const cityName = res.city?.displayName || res.city?.name || this.selectedCityName || 'Gurugram';
        const citySlug = res.city?.slug || normalizeSlug(cityName);
        const cityPath = buildCityCanonicalPath(
          { name: cityName, slug: citySlug, state: res.city?.state || 'india', countryCode: res.city?.countryCode || 'IN' },
          false,
        );
        const canonicalPath = buildCityBrandCanonicalPath(citySlug, res.brand.slug);
        this.breadcrumbs = [
          { name: 'Home', path: '/' },
          { name: `${cityName} Malls`, path: cityPath },
          { name: res.brand.name, path: canonicalPath },
        ];
        this.seo.updatePageSeo({
          title: `${res.brand.name} Stores in ${cityName} | MallCity`,
          description: `Find all ${this.branches.length} verified ${res.brand.name} branches and opening hours in ${cityName}.`,
          canonicalPath,
          robots: this.branches.length === 0 ? 'noindex, follow' : 'index, follow',
          breadcrumbs: this.breadcrumbs,
        });
      },
      error: (err) => {
        this.loadingBranches = false;
        this.branches = [];
        this.brandDetail = null;
        if (err?.status === 404 || err?.status === 410) {
          this.notFoundBrand = true;
          this.seo.setNoIndex('Brand Not Found | MallCity', `/brands/${this.brandSlug}`);
        } else {
          this.errorBanner = err?.error?.message || 'Unable to load brand branches.';
        }
      },
    });
  }

  shopPhone(shop: ShopDTO): string {
    return (shop.contact?.phone || shop.contactNumber || '').trim();
  }

  shopFloorsLabel(shop: ShopDTO): string {
    if (Array.isArray(shop.floorCodes) && shop.floorCodes.length > 0) {
      return shop.floorCodes.join(', ');
    }
    return shop.floorNo || '—';
  }

  shopImageSrc(shop: ShopDTO): string {
    return (shop.shopImg || shop.images?.[0] || 'assets/images/m1.jpg').trim();
  }

  branchStatusLabel(shop: ShopDTO, mallStatus?: string): string {
    return formatOpeningStatusLabel(
      shop.openingStatus,
      shop.status,
      mallStatus as ShopDTO['status'],
    );
  }

  shareBrandPage(): void {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => undefined);
    }
    this.copiedLink = true;
    this.toastr.success('Brand branch URL copied!');
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img && !img.src.endsWith('/assets/images/m1.jpg')) {
      img.src = 'assets/images/m1.jpg';
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
