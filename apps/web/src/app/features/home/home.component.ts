import { Component, OnInit, inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, forkJoin, of, switchMap } from 'rxjs';
import { CityDTO, MallDTO, normalizeCityText, ShopDTO } from '@mallcity/shared';
import { getCityList } from '../../shared/store/city/city.actions';
import { selectCities, selectCityError, selectCityLoading } from '../../shared/store/city/city.selectors';
import { MallService } from '../../core/services/mall.service';
import { ShopService } from '../../core/services/shop.service';

const normalize = (name: string) => normalizeCityText(name);
const cityKey = (name: string) =>
  normalize(name)
    .replace(/^gurugram$/, 'gurgaon')
    .replace(/^bangalore$/, 'bengaluru');
const matchesCityTerm = (city: CityDTO, term: string) => {
  const key = cityKey(term);
  if (!key) return false;
  const candidates = [city.name, city.displayName, city.slug, ...(city.aliases ?? [])];
  return candidates.some((candidate) => typeof candidate === 'string' && cityKey(candidate) === key);
};

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit {
  private store = inject(Store);
  private malls = inject(MallService);
  private shops = inject(ShopService);
  private requests = new Subject<string>();
  readonly loading$ = this.store.select(selectCityLoading);
  readonly error$ = this.store.select(selectCityError);
  readonly suggestions = ['Nike', 'Adidas', 'Zara', 'Croma', 'Starbucks', 'H&M'];
  readonly icons = [
    'M8 3Q12 9 16 3l6 4-3 5-3-2v11H8V10l-3 2-3-5Z',
    'M3 8q4 4 7-2l5 6 6 2 1 5H2zM2 16h19M12 9l-2 2m4 0-2 2',
    'M4 3v6q3 5 6 0V3M7 3v18M19 21V3q-5 2-4 10h4',
    'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
    'M3 5h18v12H3zM8 21h8m-4-4v4',
    'M2 9h20v12H2zM2 9V5l19-3 1 4zM6 5l3 3m4-4 3 3M10 13v5l5-2.5Z',
  ];
  readonly categories = [
    { label: 'Fashion', types: ['clothes', 'clothing', 'fashion'] },
    { label: 'Shoes', types: ['footwear', 'shoes', 'sports shoes'] },
    { label: 'Dining', types: ['restaurant', 'dining', 'food', 'cafe'] },
    { label: 'Kids', types: ['kids zone', 'kids', 'toys'] },
    { label: 'Tech', types: ['electronics', 'tech'] },
    { label: 'Cinema', types: ['cinema', 'movies'] },
  ];
  cities: CityDTO[] = [];
  city = '';
  input = '';
  query = '';
  selectedBrand = '';
  brands: string[] = [];
  catalog: MallDTO[] = [];
  outlets: ShopDTO[] = [];
  results: MallDTO[] = [];
  pending = false;
  failed = false;

  get cityLabel(): string {
    const selected = this.cities.find((c) => c.name === this.city);
    return selected?.displayName || selected?.name || this.city;
  }

  constructor() {
    this.requests
      .pipe(
        switchMap((city) =>
          forkJoin({
            malls: this.malls.getAllMalls(city),
            shops: this.shops.getShops({ city }),
          }).pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((data) => {
        this.pending = false;
        this.failed = !data;
        this.catalog = data?.malls ?? [];
        this.outlets = data?.shops ?? [];
        const names = new Map(this.outlets.map((shop) => [normalize(shop.name), shop.name.trim()]));
        this.brands = Array.from(names.values())
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b));
        this.filter();
      });
    this.store
      .select(selectCities)
      .pipe(takeUntilDestroyed())
      .subscribe((cities) => {
        this.cities = cities;
        if (cities.length)
          this.choose(
            cities.find((c) => c.name === this.city)?.name ??
              cities.find((c) => matchesCityTerm(c, 'gurgaon'))?.name ??
              cities[0].name,
          );
      });
  }
  ngOnInit() {
    this.reload();
  }
  reload() {
    this.store.dispatch(getCityList());
  }
  choose(city: string) {
    this.city = city;
    this.selectedBrand = this.input = this.query = '';
    this.catalog = this.results = [];
    this.brands = [];
    this.outlets = [];
    this.pending = true;
    this.failed = false;
    this.requests.next(city);
  }
  search(term: string) {
    const city = this.cities.find((c) => matchesCityTerm(c, term));
    if (city) this.choose(city.name);
    else {
      this.selectedBrand = this.input = this.query = term.trim();
      this.filter();
    }
    document.getElementById('matches')?.focus();
  }
  fallback(event: Event) {
    const image = event.target as HTMLImageElement;
    if (!image.src.endsWith('/assets/images/m1.jpg')) image.src = 'assets/images/m1.jpg';
  }
  private filter() {
    const key = normalize(this.query);
    this.selectedBrand = this.brands.find((name) => normalize(name) === key) || '';
    const types = this.categories.find((c) => normalize(c.label) === key)?.types;
    this.results = this.catalog.filter(
      (mall) =>
        !key ||
        (!this.selectedBrand && normalize(mall.name).includes(key)) ||
        this.outlets.some(
          (shop) =>
            (shop.mallId ? shop.mallId === (mall.id || mall._id) : shop.mallName === mall.name) &&
            (this.selectedBrand
              ? normalize(shop.name) === key
              : normalize(shop.name).includes(key) ||
                (types
                  ? types.includes(normalize(shop.shopType))
                  : normalize(shop.shopType).includes(key))),
        ),
    );
  }
}
