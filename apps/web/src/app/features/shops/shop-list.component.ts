import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Store } from '@ngrx/store';
import { Subscription, Observable } from 'rxjs';
import {
  AUDIENCE_CODES,
  AudienceCode,
  BreadcrumbItemDTO,
  buildDefaultFloors,
  buildSeedCategoryList,
  CategoryDTO,
  FlatCategoryOptionDTO,
  flattenCategoryTree,
  formatAudienceLabel,
  formatCuisineLabel,
  formatOpeningStatusLabel,
  MallDTO,
  MallFloorDTO,
  normalizeAndSortFloors,
  normalizeCityText,
  normalizeFloorCode,
  normalizeSlug,
  PaginationMetaDTO,
  ShopDTO,
} from '@mallcity/shared';
import { CategoryService } from '../../core/services/category.service';
import { MallService } from '../../core/services/mall.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastrService } from 'ngx-toastr';
import { getPagedShops } from '../../shared/store/shop/shop.actions';
import {
  selectPagedShops,
  selectPagedShopsMeta,
  selectShopLoading,
} from '../../shared/store/shop/shop.selectors';

@Component({
  selector: 'app-shop-list',
  templateUrl: './shop-list.component.html',
  styleUrls: ['./shop-list.component.scss'],
})
export class ShopListComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private store = inject(Store);
  private mallService = inject(MallService);
  private categoryService = inject(CategoryService);
  private seo = inject(SeoService);
  private toastr = inject(ToastrService);

  breadcrumbs: BreadcrumbItemDTO[] = [
    { name: 'Home', path: '/' },
    { name: 'Shops', path: '/shops' },
  ];

  brand = '';
  searchText = '';
  searchDraft = '';
  city = '';
  mallId = '';
  mallSlug = '';
  presetCategory = '';
  pageTitle = '';
  mallName = 'Selected Mall';
  copiedDirectory = false;

  page = 1;
  limit = 12;

  rawShops: ShopDTO[] = [];
  filteredShops: ShopDTO[] = [];

  mallFloors: MallFloorDTO[] = [];
  floorTabs: MallFloorDTO[] = buildDefaultFloors(4);
  selectedFloor = 'ALL';

  readonly audienceCodes: readonly AudienceCode[] = AUDIENCE_CODES;
  selectedAudiences: AudienceCode[] = [];

  private allCategories: CategoryDTO[] = buildSeedCategoryList();
  categoryOptions: FlatCategoryOptionDTO[] = flattenCategoryTree(this.allCategories);
  selectedCategories: string[] = [];

  cuisines: string[] = [];
  selectedCuisine = 'ALL';
  openNow = false;
  atTime = '';

  loading$: Observable<boolean> = this.store.select(selectShopLoading);
  meta$: Observable<PaginationMetaDTO> = this.store.select(selectPagedShopsMeta);
  private knownCuisines = new Set<string>();
  private knownFloors = new Map<string, MallFloorDTO>();
  private subs = new Subscription();
  private lastFilterSignature = '';
  private loadedMallOverviewId = '';

  ngOnInit(): void {
    this.presetCategory = (this.route.snapshot.data['presetCategory'] as string) || '';
    this.pageTitle = (this.route.snapshot.data['pageTitle'] as string) || '';
    this.categoryOptions = flattenCategoryTree(
      this.allCategories,
      this.presetCategory || undefined,
    );

    this.subs.add(
      this.categoryService.listCategories().subscribe({
        next: (categories) => {
          if (Array.isArray(categories) && categories.length > 0) {
            this.allCategories = categories;
            this.categoryOptions = flattenCategoryTree(
              categories,
              this.presetCategory || undefined,
            );
            this.selectedCategories = this.normalizeCategoryTokens(this.selectedCategories);
          }
        },
        error: () => {
          // Retain seeded fallback taxonomy when offline
        },
      }),
    );

    this.subs.add(
      this.route.queryParamMap.subscribe((paramMap) => {
        const nextMallId = paramMap.get('mallId') || '';
        const nextCity = paramMap.get('city') || '';
        const nextBrand = paramMap.get('brand') || '';
        const nextQuery = (paramMap.get('q') || '').trim();
        const rawFloor = paramMap.get('floor') || 'ALL';
        const nextFloor = rawFloor === 'ALL' ? 'ALL' : normalizeFloorCode(rawFloor);
        const nextCategories = this.normalizeCategoryTokens(
          paramMap.getAll('category').flatMap((v) => v.split(',')),
        );
        const nextAudiences = this.normalizeAudienceTokens(
          paramMap.getAll('audience').flatMap((v) => v.split(',')),
        );
        const nextCuisine = paramMap.get('cuisine') || 'ALL';
        const nextOpenNow = paramMap.get('openNow') === 'true';
        const nextAtTime = paramMap.get('at') || '';

        if (nextMallId !== this.mallId || nextCity !== this.city) {
          this.knownCuisines.clear();
          this.knownFloors.clear();
          this.mallFloors = [];
          this.mallSlug = '';
        }

        this.mallId = nextMallId;
        this.city = nextCity;
        this.brand = nextBrand;
        this.searchText = nextQuery;
        this.searchDraft = nextQuery;
        this.selectedFloor = nextFloor;
        this.selectedCategories = nextCategories;
        this.selectedAudiences = nextAudiences;
        this.selectedCuisine = nextCuisine;
        this.openNow = nextOpenNow;
        this.atTime = nextAtTime;
        this.mallName = paramMap.get('mallName') || this.pageTitle || 'Mall Stores';
        this.copiedDirectory = false;

        if (this.mallId && this.loadedMallOverviewId !== this.mallId) {
          this.loadedMallOverviewId = this.mallId;
          this.loadMallFloorDefinitions(this.mallId);
        } else if (!this.mallId) {
          this.loadedMallOverviewId = '';
          this.rebuildFloorTabs();
        }

        const filterSignature = [
          this.mallId,
          this.city,
          this.brand,
          this.searchText,
          this.selectedFloor,
          this.selectedCategories.join(','),
          this.selectedAudiences.join(','),
          this.selectedCuisine,
          this.openNow,
          this.atTime,
        ].join('|');

        const filtersChanged =
          this.lastFilterSignature !== '' && this.lastFilterSignature !== filterSignature;
        this.lastFilterSignature = filterSignature;

        this.page = filtersChanged ? 1 : Math.max(1, Number(paramMap.get('page')) || 1);
        const rawLimit = Number(paramMap.get('limit'));
        this.limit =
          Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 12;

        if (this.selectedCuisine !== 'ALL') {
          this.knownCuisines.add(this.selectedCuisine);
        }
        if (this.selectedFloor !== 'ALL') {
          this.recordKnownFloorCode(this.selectedFloor);
        }

        const activeCats =
          this.selectedCategories.length > 0
            ? this.selectedCategories
            : this.presetCategory
              ? [this.presetCategory]
              : [];
        const queryTerm = this.searchText || this.brand;

        this.store.dispatch(
          getPagedShops({
            filters: {
              ...(this.mallId ? { mallId: this.mallId } : {}),
              ...(this.city ? { city: this.city } : {}),
              ...(queryTerm ? { q: queryTerm } : {}),
              ...(this.selectedFloor !== 'ALL' ? { floor: this.selectedFloor } : {}),
              ...(activeCats.length > 0 ? { category: activeCats } : {}),
              ...(this.selectedAudiences.length > 0 ? { audience: this.selectedAudiences } : {}),
              ...(this.selectedCuisine !== 'ALL' ? { cuisine: this.selectedCuisine } : {}),
              ...(this.openNow ? { openNow: true } : {}),
              ...(this.atTime ? { at: this.atTime } : {}),
              page: this.page,
              limit: this.limit,
            },
          }),
        );
        this.updateShopDirectorySeo();
      }),
    );

    this.subs.add(
      this.store.select(selectPagedShops).subscribe((shops) => {
        this.rawShops = shops || [];
        for (const s of this.rawShops) {
          for (const cid of s.cuisineIds || []) {
            if (cid) this.knownCuisines.add(cid);
          }
          const codes =
            Array.isArray(s.floorCodes) && s.floorCodes.length > 0
              ? s.floorCodes
              : s.floorNo
                ? [s.floorNo]
                : [];
          for (const fc of codes) {
            this.recordKnownFloorCode(fc);
          }
        }
        this.cuisines = Array.from(this.knownCuisines).sort();
        this.rebuildFloorTabs();
        this.filteredShops = this.brand
          ? this.rawShops.filter(
              (shop) => shop.name.trim().toLowerCase() === this.brand.trim().toLowerCase(),
            )
          : this.rawShops;
      }),
    );
  }

  private normalizeCategoryTokens(rawTokens: string[]): string[] {
    const out: string[] = [];
    for (const token of rawTokens) {
      const trimmed = token.trim();
      if (!trimmed || trimmed.toUpperCase() === 'ALL') continue;
      const resolved = this.resolveCategorySlug(trimmed);
      if (!out.includes(resolved)) {
        out.push(resolved);
      }
    }
    return out;
  }

  private resolveCategorySlug(term: string): string {
    const normTerm = normalizeCityText(term);
    const slugTerm = normalizeSlug(term);
    for (const opt of this.categoryOptions) {
      const candidates = [opt.id, opt.slug, opt.name, ...(opt.aliases || [])];
      if (
        candidates.some(
          (c) => normalizeCityText(c) === normTerm || normalizeSlug(c) === slugTerm,
        )
      ) {
        return opt.slug;
      }
    }
    for (const cat of this.allCategories) {
      const candidates = [String(cat.id || cat._id || ''), cat.slug, cat.name, ...(cat.aliases || [])];
      if (
        candidates.some(
          (c) => c && (normalizeCityText(c) === normTerm || normalizeSlug(c) === slugTerm),
        )
      ) {
        return cat.slug;
      }
    }
    return term;
  }

  private normalizeAudienceTokens(rawTokens: string[]): AudienceCode[] {
    const out: AudienceCode[] = [];
    for (const token of rawTokens) {
      const upper = token.trim().toUpperCase() as AudienceCode;
      if ((AUDIENCE_CODES as readonly string[]).includes(upper) && !out.includes(upper)) {
        out.push(upper);
      }
    }
    return out;
  }

  private loadMallFloorDefinitions(mallId: string): void {
    this.mallService.getMallOverview(mallId).subscribe({
      next: (mall: MallDTO) => {
        if (this.mallId !== mallId) return;
        this.mallSlug = mall.slug || '';
        if (!this.route.snapshot.queryParamMap.get('mallName')) {
          this.mallName = mall.name;
        }
        const rawFloors =
          mall.floors && mall.floors.length > 0
            ? mall.floors
            : buildDefaultFloors(mall.noOffloor || 1);
        this.mallFloors = normalizeAndSortFloors(rawFloors).floors;
        this.rebuildFloorTabs();
      },
      error: () => {
        this.mallFloors = [];
        this.rebuildFloorTabs();
      },
    });
  }

  private recordKnownFloorCode(rawCode: string): void {
    const code = normalizeFloorCode(rawCode);
    if (!code || code === 'ALL' || this.knownFloors.has(code)) return;
    const matched = buildDefaultFloors(12).find((f) => f.code === code);
    this.knownFloors.set(code, matched ?? { code, name: code, order: this.inferFloorOrder(code) });
  }

  private inferFloorOrder(code: string): number {
    if (code === 'LG') return -1;
    if (code === 'G') return 0;
    const basement = /^B(\d+)$/.exec(code);
    if (basement) return -Number(basement[1]) - 1;
    const level = /^L(\d+)$/.exec(code);
    if (level) return Number(level[1]);
    return 100;
  }

  private rebuildFloorTabs(): void {
    if (this.mallFloors.length > 0) {
      this.floorTabs = this.mallFloors;
      return;
    }
    const merged = new Map<string, MallFloorDTO>();
    for (const def of buildDefaultFloors(4)) {
      merged.set(def.code, def);
    }
    for (const [code, floor] of this.knownFloors.entries()) {
      if (!merged.has(code)) merged.set(code, floor);
    }
    this.floorTabs = normalizeAndSortFloors(Array.from(merged.values())).floors;
  }

  private updateQueryFilters(
    patch: Record<string, string | string[] | number | null>,
  ): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
    });
  }

  setFloor(floorCode: string): void {
    const next = floorCode === 'ALL' ? 'ALL' : normalizeFloorCode(floorCode);
    this.selectedFloor = next;
    this.updateQueryFilters({
      floor: next === 'ALL' ? null : next,
      page: 1,
    });
  }

  toggleCategory(categorySlug: string): void {
    const resolved = this.resolveCategorySlug(categorySlug);
    const exists = this.selectedCategories.includes(resolved);
    const next = exists
      ? this.selectedCategories.filter((c) => c !== resolved)
      : [...this.selectedCategories, resolved];
    this.selectedCategories = next;
    this.updateQueryFilters({
      category: next.length > 0 ? next : null,
      page: 1,
    });
  }

  clearCategories(): void {
    this.selectedCategories = [];
    this.updateQueryFilters({
      category: null,
      page: 1,
    });
  }

  isCategorySelected(slug: string): boolean {
    return this.selectedCategories.includes(slug);
  }

  toggleAudience(code: AudienceCode): void {
    const exists = this.selectedAudiences.includes(code);
    const next = exists
      ? this.selectedAudiences.filter((a) => a !== code)
      : [...this.selectedAudiences, code];
    this.selectedAudiences = next;
    this.updateQueryFilters({
      audience: next.length > 0 ? next : null,
      page: 1,
    });
  }

  clearAudiences(): void {
    this.selectedAudiences = [];
    this.updateQueryFilters({
      audience: null,
      page: 1,
    });
  }

  isAudienceSelected(code: AudienceCode): boolean {
    return this.selectedAudiences.includes(code);
  }

  setCuisine(cuisine: string): void {
    this.selectedCuisine = cuisine;
    this.updateQueryFilters({
      cuisine: cuisine === 'ALL' ? null : cuisine,
      page: 1,
    });
  }

  toggleOpenNow(): void {
    this.openNow = !this.openNow;
    this.updateQueryFilters({
      openNow: this.openNow ? 'true' : null,
      page: 1,
    });
  }

  shopStatusLabel(shop: ShopDTO): string {
    return formatOpeningStatusLabel(shop.openingStatus, shop.status);
  }

  applySearch(term: string): void {
    const trimmed = term.trim();
    this.searchDraft = trimmed;
    this.searchText = trimmed;
    this.updateQueryFilters({
      q: trimmed || null,
      page: 1,
    });
  }

  clearSearch(): void {
    this.applySearch('');
  }

  shareDirectory(): void {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => undefined);
    }
    this.copiedDirectory = true;
    this.toastr.success('Directory link copied to clipboard!');
  }

  get currentDirectoryUrl(): string {
    return this.router.url;
  }

  shopDetailId(shop: ShopDTO): string {
    return shop.id || shop._id || shop.slug || '';
  }

  shopDetailQueryParams(shop: ShopDTO): Record<string, string> | null {
    const out: Record<string, string> = {};
    if (!shop.id && !shop._id && shop.mallId) out['mallId'] = shop.mallId;
    if (this.atTime) out['at'] = this.atTime;
    return Object.keys(out).length > 0 ? out : null;
  }

  shopPhone(shop: ShopDTO): string {
    return (shop.contact?.phone || shop.contactNumber || '').trim();
  }

  shopImageSrc(shop: ShopDTO): string {
    return (shop.shopImg || shop.images?.[0] || 'assets/images/m1.jpg').trim();
  }

  shopDirectionsUrl(shop: ShopDTO): string | undefined {
    return shop.directionsUrl || undefined;
  }

  onPageChange(event: PageEvent): void {
    this.updateQueryFilters({
      page: event.pageIndex + 1,
      limit: event.pageSize,
    });
  }

  categoryLabel(slugOrTerm: string): string {
    const found = this.categoryOptions.find(
      (c) =>
        normalizeSlug(c.slug) === normalizeSlug(slugOrTerm) ||
        normalizeCityText(c.name) === normalizeCityText(slugOrTerm),
    );
    return found?.name || slugOrTerm;
  }

  primaryAliasHint(cat: FlatCategoryOptionDTO): string {
    const first = cat.aliases?.[0];
    if (!first) return '';
    if (normalizeCityText(first).startsWith(normalizeCityText(cat.name))) {
      return '';
    }
    return first;
  }

  get selectedCategoriesSummary(): string {
    if (this.selectedCategories.length === 0) return 'All categories';
    return this.selectedCategories.map((slug) => this.categoryLabel(slug)).join(', ');
  }

  get activeFilterSummaryText(): string {
    const parts: string[] = [];
    if (this.searchText) parts.push(`search "${this.searchText}"`);
    if (this.selectedFloor !== 'ALL') parts.push(`floor ${this.selectedFloor}`);
    if (this.selectedCategories.length > 0) {
      parts.push(`categories (${this.selectedCategoriesSummary})`);
    }
    if (this.selectedAudiences.length > 0) {
      parts.push(
        `audience (${this.selectedAudiences.map((a) => this.audienceLabel(a)).join(', ')})`,
      );
    }
    if (this.selectedCuisine !== 'ALL') {
      parts.push(`cuisine ${this.cuisineLabel(this.selectedCuisine)}`);
    }
    if (this.openNow) {
      parts.push('Open now');
    }
    return parts.length > 0 ? parts.join(' and ') : 'current selection';
  }

  audienceLabel(code: string): string {
    return formatAudienceLabel(code);
  }

  shopOfferingsDisplay(shop: ShopDTO): Array<{ label: string; audiencesLabel: string }> {
    const list = shop.offerings || [];
    if (list.length === 0) return [];
    return list.map((off) => ({
      label: off.categoryName || this.categoryLabel(off.categorySlug || off.categoryId),
      audiencesLabel:
        off.audiences && off.audiences.length > 0
          ? off.audiences.map((a) => formatAudienceLabel(a)).join(', ')
          : '',
    }));
  }

  shopFloorsLabel(shop: ShopDTO): string {
    if (Array.isArray(shop.floorCodes) && shop.floorCodes.length > 0) {
      return shop.floorCodes.join(', ');
    }
    return shop.floorNo || '—';
  }

  cuisineLabel(slug: string): string {
    return formatCuisineLabel(slug);
  }

  get hasActiveFilters(): boolean {
    return Boolean(
      this.brand ||
        this.searchText ||
        this.selectedFloor !== 'ALL' ||
        this.selectedCategories.length > 0 ||
        this.selectedAudiences.length > 0 ||
        this.selectedCuisine !== 'ALL' ||
        this.openNow,
    );
  }

  resetFilters(): void {
    this.brand = '';
    this.searchDraft = '';
    this.searchText = '';
    this.selectedFloor = 'ALL';
    this.selectedCategories = [];
    this.selectedAudiences = [];
    this.selectedCuisine = 'ALL';
    this.openNow = false;
    this.updateQueryFilters({
      brand: null,
      q: null,
      floor: null,
      category: null,
      audience: null,
      cuisine: null,
      openNow: null,
      page: 1,
    });
  }

  onShopImageError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img && !img.src.endsWith('/assets/images/m1.jpg')) {
      img.src = 'assets/images/m1.jpg';
    }
  }

  goBack(): void {
    window.history.back();
  }

  private updateShopDirectorySeo(): void {
    const isDining = this.presetCategory === 'food-and-beverages';
    const basePath = isDining ? '/dining' : '/shops';
    const hasFilters = Boolean(
      this.mallId ||
        this.city ||
        this.searchText ||
        this.brand ||
        this.selectedFloor !== 'ALL' ||
        this.selectedCategories.length > 0 ||
        this.selectedAudiences.length > 0 ||
        this.selectedCuisine !== 'ALL' ||
        this.openNow ||
        this.atTime ||
        this.page > 1,
    );

    const heading = isDining
      ? 'Dining & Restaurants Across Malls'
      : this.mallName && this.mallName !== 'Mall Stores'
        ? `${this.mallName} Directory`
        : 'All Verified Stores & Outlets';

    this.breadcrumbs = [
      { name: 'Home', path: '/' },
      { name: isDining ? 'Dining' : 'Shops', path: basePath },
    ];
    if (this.mallId && this.mallName && this.mallName !== 'Mall Stores') {
      this.breadcrumbs.push({
        name: this.mallName,
        path: `/malls/${this.mallSlug || this.mallId}`,
      });
    }

    this.seo.updatePageSeo({
      title: `${heading} | MallCity`,
      description: `Browse verified ${isDining ? 'dining venues and restaurants' : 'stores and outlets'} with live opening hours on MallCity.`,
      canonicalPath: basePath,
      robots: hasFilters ? 'noindex, follow' : 'index, follow',
      breadcrumbs: this.breadcrumbs,
    });
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
