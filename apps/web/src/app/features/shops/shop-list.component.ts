import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Subscription, Observable } from 'rxjs';
import { formatCuisineLabel, ShopDTO } from '@mallcity/shared';
import { getShopList } from '../../shared/store/shop/shop.actions';
import { selectShopLoading, selectShops } from '../../shared/store/shop/shop.selectors';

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

  rawShops: ShopDTO[] = [];
  filteredShops: ShopDTO[] = [];

  floors: string[] = ['ALL', 'ground', '1st floor', '2nd floor', '3rd floor'];
  selectedFloor = 'ALL';

  categories: string[] = ['ALL', 'Clothes', 'Restaurant', 'Cafe', 'Fast food', 'Kids Zone', 'Saloon', 'Electronics'];
  selectedCategory = 'ALL';

  cuisines: string[] = [];
  selectedCuisine = 'ALL';

  loading$: Observable<boolean> = this.store.select(selectShopLoading);
  private shopSub?: Subscription;

  ngOnInit(): void {
    this.presetCategory = (this.route.snapshot.data['presetCategory'] as string) || '';
    this.pageTitle = (this.route.snapshot.data['pageTitle'] as string) || '';

    this.route.queryParams.subscribe((params) => {
      this.mallId = params['mallId'] || '';
      this.city = params['city'] || '';
      this.brand = params['brand'] || '';
      this.selectedCuisine = params['cuisine'] || 'ALL';
      this.mallName = params['mallName'] || this.pageTitle || 'Mall Stores';

      const activeCat = params['category'] || this.presetCategory || undefined;
      this.store.dispatch(
        getShopList({
          filters: {
            ...(this.mallId ? { mallId: this.mallId } : {}),
            ...(this.city ? { city: this.city } : {}),
            ...(activeCat ? { category: activeCat } : {}),
          },
        }),
      );
    });

    this.shopSub = this.store.select(selectShops).subscribe((shops) => {
      this.rawShops = shops || [];
      this.cuisines = Array.from(
        new Set(this.rawShops.flatMap((s) => s.cuisineIds || []).filter(Boolean)),
      ).sort();
      this.applyFilter();
    });
  }

  setFloor(floor: string): void {
    this.selectedFloor = floor;
    this.applyFilter();
  }

  setCategory(category: string): void {
    this.selectedCategory = category;
    this.applyFilter();
  }

  setCuisine(cuisine: string): void {
    this.selectedCuisine = cuisine;
    this.applyFilter();
  }

  cuisineLabel(slug: string): string {
    return formatCuisineLabel(slug);
  }

  resetFilters(): void {
    this.brand = '';
    if (this.route.snapshot.queryParamMap.has('brand')) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { brand: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
    this.selectedFloor = 'ALL';
    this.selectedCategory = 'ALL';
    this.selectedCuisine = 'ALL';
    this.applyFilter();
  }

  applyFilter(): void {
    this.filteredShops = this.rawShops.filter((shop) => {
      const floorText = `${shop.floorNo || ''} ${(shop.floorCodes || []).join(' ')}`.toLowerCase();
      const matchesFloor =
        this.selectedFloor === 'ALL' ||
        floorText.includes(this.selectedFloor.toLowerCase().split(' ')[0]);

      const catNeedle = this.selectedCategory.toLowerCase();
      const matchesCategory =
        this.selectedCategory === 'ALL' ||
        (shop.shopType || '').toLowerCase() === catNeedle ||
        (shop.offerings || []).some(
          (o) =>
            (o.categoryName || '').toLowerCase() === catNeedle ||
            (o.categorySlug || '').toLowerCase() === catNeedle,
        );

      const matchesCuisine =
        this.selectedCuisine === 'ALL' ||
        (shop.cuisineIds || []).some((c) => c.toLowerCase() === this.selectedCuisine.toLowerCase());

      return (
        matchesFloor &&
        matchesCategory &&
        matchesCuisine &&
        (!this.brand || shop.name.trim().toLowerCase() === this.brand.toLowerCase())
      );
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
