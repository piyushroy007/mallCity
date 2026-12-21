import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, forkJoin, of, switchMap } from 'rxjs';
import { CityDTO, MallDTO, normalizeCityText, normalizeSlug, ShopDTO } from '@mallcity/shared';
import { getCityList } from '../../shared/store/city/city.actions';
import {
  selectCities,
  selectCityError,
  selectCityLoading,
} from '../../shared/store/city/city.selectors';
import { MallService } from '../../core/services/mall.service';
import { AnalyticsService } from '../../core/services/analytics.service';
import { SeoService } from '../../core/services/seo.service';
import { ShopService } from '../../core/services/shop.service';
import {
  RecentHistoryService,
  RecentMallEntry,
  RecentSearchEntry,
} from '../../core/services/recent-history.service';

export interface HomeSuggestionOption {
  kind: 'city' | 'mall' | 'brand';
  label: string;
  city?: CityDTO;
}

const normalize = (name: string) => normalizeCityText(name);
const cityKey = (name: string) =>
  normalize(name)
    .replace(/^gurugram$/, 'gurgaon')
    .replace(/^bangalore$/, 'bengaluru');

const matchesCityTerm = (city: CityDTO, term: string): boolean => {
  const key = cityKey(term);
  if (!key) return false;
  const candidates = [city.name, city.displayName, city.slug, ...(city.aliases ?? [])];
  return candidates.some((candidate) => typeof candidate === 'string' && cityKey(candidate) === key);
};

const matchesCityQuery = (city: CityDTO, term: string): boolean => {
  const key = cityKey(term);
  const raw = normalize(term);
  if (!raw) return true;
  const candidates = [
    city.name,
    city.displayName,
    city.slug,
    city.state,
    ...(city.aliases ?? []),
  ];
  return candidates.some((candidate) => {
    if (typeof candidate !== 'string') return false;
    const norm = normalize(candidate);
    return norm.includes(raw) || cityKey(candidate).includes(key);
  });
};

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit {
  private store = inject(Store);
  private router = inject(Router);
  private malls = inject(MallService);
  private analytics = inject(AnalyticsService);
  private seo = inject(SeoService);
  private shops = inject(ShopService);
  private history = inject(RecentHistoryService);
  private requests = new Subject<{ city: string; cityId?: string }>();
  private skipNextSubmit = false;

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
    { label: 'Fashion', slug: 'fashion', types: ['clothes', 'clothing', 'fashion'] },
    { label: 'Shoes', slug: 'footwear', types: ['footwear', 'shoes', 'sports shoes', 'casual shoes', 'formal shoes', 'sandals'] },
    { label: 'Dining', slug: 'food-and-beverages', types: ['restaurant', 'dining', 'food', 'cafe', 'fast food', 'desserts', 'food court'] },
    { label: 'Kids', slug: 'kids-play-area', types: ['kids zone', 'kids', 'toys', 'kids play area'] },
    { label: 'Tech', slug: 'electronics', types: ['electronics', 'tech', 'mobiles', 'laptops'] },
    { label: 'Cinema', slug: 'cinema', types: ['cinema', 'movies'] },
  ];

  cities: CityDTO[] = [];
  city = '';
  selectedCityId = '';
  selectedCityKey = '';
  ambiguousCities: CityDTO[] = [];
  input = '';
  query = '';
  selectedBrand = '';
  selectedCategorySlug = '';
  brands: string[] = [];
  catalog: MallDTO[] = [];
  outlets: ShopDTO[] = [];
  results: MallDTO[] = [];
  recentMalls: RecentMallEntry[] = [];
  recentSearches: RecentSearchEntry[] = [];
  pending = false;
  failed = false;

  private cachedPopularCitiesSource: CityDTO[] = [];
  private cachedPopularCities: CityDTO[] = [];
  private lastAutoTerm = '\0';
  private lastAutoCities: CityDTO[] = [];
  private lastAutoCatalog: MallDTO[] = [];
  private lastAutoBrands: string[] = [];
  private cachedAutocompleteOptions: HomeSuggestionOption[] = [];

  get cityLabel(): string {
    const selected = this.findSelectedCity();
    return selected?.displayName || selected?.name || this.city;
  }

  get popularCities(): CityDTO[] {
    if (this.cachedPopularCitiesSource !== this.cities) {
      this.cachedPopularCitiesSource = this.cities;
      this.cachedPopularCities = this.cities.slice(0, 4);
    }
    return this.cachedPopularCities;
  }

  get autocompleteOptions(): HomeSuggestionOption[] {
    const term = typeof this.input === 'string' ? this.input.trim() : '';
    if (
      term === this.lastAutoTerm &&
      this.cities === this.lastAutoCities &&
      this.catalog === this.lastAutoCatalog &&
      this.brands === this.lastAutoBrands
    ) {
      return this.cachedAutocompleteOptions;
    }

    this.lastAutoTerm = term;
    this.lastAutoCities = this.cities;
    this.lastAutoCatalog = this.catalog;
    this.lastAutoBrands = this.brands;

    const cityMatches: HomeSuggestionOption[] = this.cities
      .filter((c) => matchesCityQuery(c, term))
      .slice(0, 6)
      .map((c) => ({
        kind: 'city',
        label: this.cityOptionLabel(c),
        city: c,
      }));

    if (!term) {
      this.cachedAutocompleteOptions = cityMatches;
      return this.cachedAutocompleteOptions;
    }

    const raw = normalize(term);
    const mallMatches: HomeSuggestionOption[] = this.catalog
      .filter((m) => normalize(m.name).includes(raw))
      .slice(0, 4)
      .map((m) => ({ kind: 'mall', label: m.name }));

    const brandMatches: HomeSuggestionOption[] = (this.brands.length ? this.brands : this.suggestions)
      .filter((b) => normalize(b).includes(raw))
      .slice(0, 5)
      .map((b) => ({ kind: 'brand', label: b }));

    this.cachedAutocompleteOptions = [...cityMatches, ...mallMatches, ...brandMatches];
    return this.cachedAutocompleteOptions;
  }

  readonly trackSuggestion = (_index: number, option: HomeSuggestionOption): string => {
    return `${option.kind}:${option.city ? this.cityOptionKey(option.city) : option.label}`;
  };

  constructor() {
    this.requests
      .pipe(
        switchMap((target) =>
          forkJoin({
            malls: this.malls.getAllMalls(target.city, false, target.cityId),
            shops: this.shops.getShops({
              city: target.city,
              ...(target.cityId ? { cityId: target.cityId } : {}),
            }),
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
        if (cities.length) {
          const preferred =
            this.findSelectedCity() ??
            cities.find((c) => matchesCityTerm(c, 'gurgaon')) ??
            cities[0];
          this.chooseCity(preferred);
        }
      });
  }

  ngOnInit(): void {
    this.seo.updatePageSeo({
      title: 'MallCity — Verified Malls, Stores, Dining & Live Opening Hours',
      description:
        'Discover verified shopping malls, store directories, live opening hours, brands, and directions on MallCity.',
      canonicalPath: '/',
      robots: 'index, follow',
    });
    this.refreshRecentHistory();
    this.reload();
  }

  reload(): void {
    this.store.dispatch(getCityList());
  }

  cityOptionKey(location: CityDTO): string {
    const duplicateCount = this.cities.filter(
      (c) => normalize(c.name) === normalize(location.name),
    ).length;
    if (duplicateCount > 1) {
      const idPart = location.id || location._id || String(location.cityCode);
      return `${location.name}::${idPart}`;
    }
    return location.name;
  }

  cityOptionLabel(location: CityDTO): string {
    const title = location.displayName || location.name;
    const region = location.countryCode
      ? `${location.state}, ${location.countryCode}`
      : location.state;
    return `${title} · ${region}`;
  }

  choose(optionValueOrName: string): void {
    const matched =
      this.cities.find((c) => this.cityOptionKey(c) === optionValueOrName) ??
      this.cities.find((c) => normalize(c.name) === normalize(optionValueOrName));
    if (matched) {
      this.chooseCity(matched);
      return;
    }

    this.city = optionValueOrName;
    this.selectedCityId = '';
    this.selectedCityKey = optionValueOrName;
    this.ambiguousCities = [];
    this.selectedBrand = this.input = this.query = '';
    this.catalog = this.results = [];
    this.brands = [];
    this.outlets = [];
    this.pending = true;
    this.failed = false;
    this.requests.next({ city: optionValueOrName });
  }

  chooseCity(selected: CityDTO): void {
    this.city = selected.name;
    this.selectedCityId = selected.id || selected._id || '';
    this.analytics.trackEvent({
      eventType: 'city_select',
      citySlug: selected.slug || normalizeSlug(selected.name),
      entityType: 'City',
      ...(this.selectedCityId ? { entityId: this.selectedCityId } : {}),
    });
    this.selectedCityKey = this.cityOptionKey(selected);
    this.ambiguousCities = [];
    this.selectedBrand = this.input = this.query = '';
    this.catalog = this.results = [];
    this.brands = [];
    this.outlets = [];
    this.pending = true;
    this.failed = false;
    this.requests.next({
      city: selected.name,
      ...(this.selectedCityId ? { cityId: this.selectedCityId } : {}),
    });
  }

  isSelectedCity(location: CityDTO): boolean {
    const id = location.id || location._id || '';
    if (id && this.selectedCityId) {
      return id === this.selectedCityId;
    }
    return normalize(location.name) === normalize(this.city);
  }

  displaySuggestion = (value: HomeSuggestionOption | string | null): string => {
    if (!value) return '';
    if (typeof value === 'string') return value;
    return value.kind === 'city' ? '' : value.label;
  };

  onAutocompleteSelected(option: HomeSuggestionOption): void {
    this.skipNextSubmit = true;
    queueMicrotask(() => {
      this.skipNextSubmit = false;
    });

    if (option.kind === 'city' && option.city) {
      this.chooseCity(option.city);
      document.getElementById('matches')?.focus({ preventScroll: true });
      return;
    }

    this.search(option.label);
  }

  search(term: string | HomeSuggestionOption): void {
    if (this.skipNextSubmit) {
      this.skipNextSubmit = false;
      return;
    }

    const raw = typeof term === 'string' ? term : term?.label || '';
    const trimmed = raw.trim();
    if (!trimmed) {
      this.ambiguousCities = [];
      this.selectedBrand = this.input = this.query = '';
      this.filter();
      return;
    }

    const matchingCities = this.cities.filter((c) => matchesCityTerm(c, trimmed));
    if (matchingCities.length === 1) {
      this.chooseCity(matchingCities[0]);
      document.getElementById('matches')?.focus({ preventScroll: true });
      return;
    }
    if (matchingCities.length > 1) {
      this.ambiguousCities = matchingCities;
      this.input = trimmed;
      return;
    }

    if (this.isShoppingIntentQuestion(trimmed)) {
      this.recentSearches = this.history.recordSearch(trimmed, this.city);
      this.router.navigate(['/search'], {
        queryParams: { q: trimmed },
      });
      return;
    }

    this.ambiguousCities = [];
    this.selectedBrand = this.input = this.query = trimmed;
    this.recentSearches = this.history.recordSearch(trimmed, this.city);
    this.filter();
    document.getElementById('matches')?.focus({ preventScroll: true });
  }

  private isShoppingIntentQuestion(term: string): boolean {
    const exactCatalogMatch =
      this.catalog.some((m) => normalize(m.name) === normalize(term)) ||
      this.brands.some((b) => normalize(b) === normalize(term));
    if (exactCatalogMatch) return false;
    return /\b(which\s+mall|where\s+can|i\s+want\s+to|looking\s+for|in\s+[a-z]{3,}|open\s+now)\b/i.test(
      term,
    ) || term.split(/\s+/).length >= 4;
  }

  recordMallVisit(mall: MallDTO): void {
    this.recentMalls = this.history.recordMallView(mall);
  }

  clearRecentHistory(): void {
    this.history.clearHistory();
    this.recentMalls = [];
    this.recentSearches = [];
  }

  fallback(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (!image.src.endsWith('/assets/images/m1.jpg')) image.src = 'assets/images/m1.jpg';
  }

  get selectedBrandSlug(): string {
    return this.selectedBrand ? normalizeSlug(this.selectedBrand) : '';
  }

  private findSelectedCity(): CityDTO | undefined {
    if (this.selectedCityId) {
      const byId = this.cities.find((c) => (c.id || c._id) === this.selectedCityId);
      if (byId) return byId;
    }
    return this.cities.find((c) => c.name === this.city);
  }

  private refreshRecentHistory(): void {
    this.recentMalls = this.history.getRecentMalls();
    this.recentSearches = this.history.getRecentSearches();
  }

  private filter(): void {
    const key = normalize(this.query);
    this.selectedBrand = this.brands.find((name) => normalize(name) === key) || '';
    const matchedCat = this.categories.find(
      (c) => normalize(c.label) === key || normalize(c.slug) === key,
    );
    this.selectedCategorySlug = matchedCat?.slug || '';
    const types = matchedCat?.types;
    this.results = this.catalog.filter(
      (mall) =>
        !key ||
        (!this.selectedBrand && normalize(mall.name).includes(key)) ||
        this.outlets.some((shop) => {
          const belongsToMall = shop.mallId
            ? shop.mallId === (mall.id || mall._id)
            : shop.mallName === mall.name;
          if (!belongsToMall) return false;
          if (this.selectedBrand) return normalize(shop.name) === key;
          if (normalize(shop.name).includes(key)) return true;

          const shopLabels = [
            shop.shopType,
            ...(shop.offerings ?? []).flatMap((o) => [o.categoryName || '', o.categorySlug || '']),
          ]
            .filter(Boolean)
            .map((v) => normalize(v));

          return types
            ? shopLabels.some((lbl) => types.includes(lbl))
            : shopLabels.some((lbl) => lbl.includes(key));
        }),
    );
  }
}
