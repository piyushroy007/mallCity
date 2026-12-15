import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Store } from '@ngrx/store';
import { Subscription, Observable } from 'rxjs';
import {
  buildDefaultFloors,
  formatCuisineLabel,
  MallDTO,
  MallFloorDTO,
  normalizeAndSortFloors,
  normalizeFloorCode,
  PaginationMetaDTO,
  ShopDTO,
} from '@mallcity/shared';
import { MallService } from '../../core/services/mall.service';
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

  brand = '';
  city = '';
  mallId = '';
  mallSlug = '';
  presetCategory = '';
  pageTitle = '';
  mallName = 'Selected Mall';

  page = 1;
  limit = 12;

  rawShops: ShopDTO[] = [];
  filteredShops: ShopDTO[] = [];

  mallFloors: MallFloorDTO[] = [];
  floorTabs: MallFloorDTO[] = buildDefaultFloors(4);
  selectedFloor = 'ALL';

  categories: string[] = ['ALL', 'Clothes', 'Restaurant', 'Cafe', 'Fast food', 'Kids Zone', 'Saloon', 'Electronics'];
  selectedCategory = 'ALL';

  cuisines: string[] = [];
  selectedCuisine = 'ALL';

  loading$: Observable<boolean> = this.store.select(selectShopLoading);
  meta$: Observable<PaginationMetaDTO> = this.store.select(selectPagedShopsMeta);
  private knownCuisines = new Set<string>();
  private knownFloors = new Map<string, MallFloorDTO>();
  private shopSub?: Subscription;
  private lastFilterSignature = '';
  private loadedMallOverviewId = '';

  ngOnInit(): void {
    this.presetCategory = (this.route.snapshot.data['presetCategory'] as string) || '';
    this.pageTitle = (this.route.snapshot.data['pageTitle'] as string) || '';

    this.route.queryParams.subscribe((params) => {
      const nextMallId = params['mallId'] || '';
      const nextCity = params['city'] || '';
      const nextBrand = params['brand'] || '';
      const rawFloor = params['floor'] || 'ALL';
      const nextFloor = rawFloor === 'ALL' ? 'ALL' : normalizeFloorCode(rawFloor);
      const nextCategory = params['category'] || 'ALL';
      const nextCuisine = params['cuisine'] || 'ALL';

      if (nextMallId !== this.mallId || nextCity !== this.city) {
        this.knownCuisines.clear();
        this.knownFloors.clear();
        this.mallFloors = [];
        this.mallSlug = '';
      }

      this.mallId = nextMallId;
      this.city = nextCity;
      this.brand = nextBrand;
      this.selectedFloor = nextFloor;
      this.selectedCategory = nextCategory;
      this.selectedCuisine = nextCuisine;
      this.mallName = params['mallName'] || this.pageTitle || 'Mall Stores';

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
        this.selectedFloor,
        this.selectedCategory,
        this.selectedCuisine,
      ].join('|');

      const filtersChanged =
        this.lastFilterSignature !== '' && this.lastFilterSignature !== filterSignature;
      this.lastFilterSignature = filterSignature;

      this.page = filtersChanged ? 1 : Math.max(1, Number(params['page']) || 1);
      const rawLimit = Number(params['limit']);
      this.limit =
        Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 12;

      if (this.selectedCuisine !== 'ALL') {
        this.knownCuisines.add(this.selectedCuisine);
      }
      if (this.selectedFloor !== 'ALL') {
        this.recordKnownFloorCode(this.selectedFloor);
      }

      const activeCat =
        this.selectedCategory !== 'ALL'
          ? this.selectedCategory
          : this.presetCategory || undefined;

      this.store.dispatch(
        getPagedShops({
          filters: {
            ...(this.mallId ? { mallId: this.mallId } : {}),
            ...(this.city ? { city: this.city } : {}),
            ...(this.brand ? { q: this.brand } : {}),
            ...(this.selectedFloor !== 'ALL' ? { floor: this.selectedFloor } : {}),
            ...(activeCat ? { category: activeCat } : {}),
            ...(this.selectedCuisine !== 'ALL' ? { cuisine: this.selectedCuisine } : {}),
            page: this.page,
            limit: this.limit,
          },
        }),
      );
    });

    this.shopSub = this.store.select(selectPagedShops).subscribe((shops) => {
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
    });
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

  private updateQueryFilters(patch: Record<string, string | number | null>): void {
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

  setCategory(category: string): void {
    this.selectedCategory = category;
    this.updateQueryFilters({
      category: category === 'ALL' ? null : category,
      page: 1,
    });
  }

  setCuisine(cuisine: string): void {
    this.selectedCuisine = cuisine;
    this.updateQueryFilters({
      cuisine: cuisine === 'ALL' ? null : cuisine,
      page: 1,
    });
  }

  onPageChange(event: PageEvent): void {
    this.updateQueryFilters({
      page: event.pageIndex + 1,
      limit: event.pageSize,
    });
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
        this.selectedFloor !== 'ALL' ||
        this.selectedCategory !== 'ALL' ||
        this.selectedCuisine !== 'ALL',
    );
  }

  resetFilters(): void {
    this.brand = '';
    this.selectedFloor = 'ALL';
    this.selectedCategory = 'ALL';
    this.selectedCuisine = 'ALL';
    this.updateQueryFilters({
      brand: null,
      floor: null,
      category: null,
      cuisine: null,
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

  ngOnDestroy(): void {
    this.shopSub?.unsubscribe();
  }
}
