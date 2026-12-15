import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Store } from '@ngrx/store';
import { Subscription, Observable } from 'rxjs';
import { formatCuisineLabel, PaginationMetaDTO, ShopDTO } from '@mallcity/shared';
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

  brand = '';
  city = '';
  mallId = '';
  presetCategory = '';
  pageTitle = '';
  mallName = 'Selected Mall';

  page = 1;
  limit = 12;

  rawShops: ShopDTO[] = [];
  filteredShops: ShopDTO[] = [];

  floors: string[] = ['ALL', 'ground', '1st floor', '2nd floor', '3rd floor'];
  selectedFloor = 'ALL';

  categories: string[] = ['ALL', 'Clothes', 'Restaurant', 'Cafe', 'Fast food', 'Kids Zone', 'Saloon', 'Electronics'];
  selectedCategory = 'ALL';

  cuisines: string[] = [];
  selectedCuisine = 'ALL';

  loading$: Observable<boolean> = this.store.select(selectShopLoading);
  meta$: Observable<PaginationMetaDTO> = this.store.select(selectPagedShopsMeta);
  private knownCuisines = new Set<string>();
  private shopSub?: Subscription;
  private lastFilterSignature = '';

  ngOnInit(): void {
    this.presetCategory = (this.route.snapshot.data['presetCategory'] as string) || '';
    this.pageTitle = (this.route.snapshot.data['pageTitle'] as string) || '';

    this.route.queryParams.subscribe((params) => {
      const nextMallId = params['mallId'] || '';
      const nextCity = params['city'] || '';
      const nextBrand = params['brand'] || '';
      const nextFloor = params['floor'] || 'ALL';
      const nextCategory = params['category'] || 'ALL';
      const nextCuisine = params['cuisine'] || 'ALL';

      if (nextMallId !== this.mallId || nextCity !== this.city) {
        this.knownCuisines.clear();
      }

      this.mallId = nextMallId;
      this.city = nextCity;
      this.brand = nextBrand;
      this.selectedFloor = nextFloor;
      this.selectedCategory = nextCategory;
      this.selectedCuisine = nextCuisine;
      this.mallName = params['mallName'] || this.pageTitle || 'Mall Stores';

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
      }
      this.cuisines = Array.from(this.knownCuisines).sort();
      this.filteredShops = this.brand
        ? this.rawShops.filter(
            (shop) => shop.name.trim().toLowerCase() === this.brand.trim().toLowerCase(),
          )
        : this.rawShops;
    });
  }

  private updateQueryFilters(patch: Record<string, string | number | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
    });
  }

  setFloor(floor: string): void {
    this.selectedFloor = floor;
    this.updateQueryFilters({
      floor: floor === 'ALL' ? null : floor,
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

  cuisineLabel(slug: string): string {
    return formatCuisineLabel(slug);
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
    if (img) {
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
