import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, UrlSegment } from '@angular/router';
import { Subscription, catchError, combineLatest, filter, forkJoin, of, startWith } from 'rxjs';
import {
  BrandBranchDTO,
  BrandDTO,
  BreadcrumbItemDTO,
  buildCityBrandCanonicalPath,
  buildCityCanonicalPath,
  buildCityCategoryCanonicalPath,
  buildCountrySlug,
  buildMallCanonicalPath,
  buildOutletJsonLd,
  buildShopCanonicalPath,
  buildShoppingCenterJsonLd,
  CategoryDTO,
  CityDTO,
  formatAddressSummary,
  formatOpeningStatusLabel,
  MallDTO,
  normalizeCityText,
  normalizeSlug,
  resolveMallDirectionsUrl,
  ShopDTO,
  toAbsoluteUrl,
} from '@mallcity/shared';
import { BrandService } from '../../core/services/brand.service';
import { CategoryService } from '../../core/services/category.service';
import { CityService } from '../../core/services/city.service';
import { MallService } from '../../core/services/mall.service';
import { SeoService } from '../../core/services/seo.service';
import { ShopService } from '../../core/services/shop.service';

type CanonicalViewMode = 'loading' | 'cityMalls' | 'mall' | 'shop' | 'category' | 'brand' | 'notFound';

@Component({
  selector: 'app-canonical-page',
  templateUrl: './canonical.component.html',
  styleUrls: ['./canonical.component.scss'],
})
export class CanonicalPageComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cityService = inject(CityService);
  private mallService = inject(MallService);
  private shopService = inject(ShopService);
  private brandService = inject(BrandService);
  private categoryService = inject(CategoryService);
  private seo = inject(SeoService);
  private subs = new Subscription();

  viewMode: CanonicalViewMode = 'loading';
  breadcrumbs: BreadcrumbItemDTO[] = [];
  city: CityDTO | null = null;
  cityMalls: MallDTO[] = [];
  mall: MallDTO | null = null;
  mallShops: ShopDTO[] = [];
  shop: ShopDTO | null = null;
  brand: BrandDTO | null = null;
  category: CategoryDTO | null = null;
  categoryShops: ShopDTO[] = [];
  brandBranches: BrandBranchDTO[] = [];
  directionsUrl?: string;
  notFoundTitle = 'Page not found';
  notFoundMessage = 'This mall, store, category, or city route is unavailable.';

  ngOnInit(): void {
    const urlSource$ = this.route.parent?.url ?? this.route.url;
    const nav$ = this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      startWith(null),
    );
    this.subs.add(
      combineLatest([urlSource$, this.route.queryParamMap, nav$]).subscribe(([segments, qp]) => {
        const parentSegments = segments.map((s: UrlSegment) => s.path).filter(Boolean);
        const routerPathSegments = (this.router.url.split('?')[0] || '')
          .split('/')
          .filter(Boolean);
        const resolvedSegments =
          parentSegments.length > 0 ? parentSegments : routerPathSegments;
        const hasQueryFilters = qp.keys.length > 0;
        this.resolveSegments(resolvedSegments, hasQueryFilters);
      }),
    );
  }

  private resolveSegments(segments: string[], hasQueryFilters: boolean): void {
    this.viewMode = 'loading';
    this.mall = null;
    this.shop = null;
    this.cityMalls = [];
    this.mallShops = [];
    this.categoryShops = [];
    this.brandBranches = [];

    this.subs.add(
      this.cityService
        .getAllCities()
        .pipe(catchError(() => of([] as CityDTO[])))
        .subscribe((cities) => {
          const activeCities = cities.filter((c) => c.isActive !== false);
          const duplicates = this.computeDuplicateCityNames(activeCities);

          if (segments.length === 2) {
            this.handleTwoSegments(activeCities, duplicates, segments[0], segments[1], hasQueryFilters);
            return;
          }
          if (segments.length === 3) {
            this.handleThreeSegments(
              activeCities,
              duplicates,
              segments[0],
              segments[1],
              segments[2],
              hasQueryFilters,
            );
            return;
          }
          this.renderNotFound('Page not found', 'Unsupported directory route.', '/' + segments.join('/'));
        }),
    );
  }

  private handleTwoSegments(
    cities: CityDTO[],
    duplicates: Set<string>,
    citySeg: string,
    secondSeg: string,
    hasQueryFilters: boolean,
  ): void {
    const city = this.findCityBySegment(cities, citySeg);
    if (!city) {
      this.renderNotFound('City not found', `No active city matches "${citySeg}".`, `/${citySeg}/${secondSeg}`);
      return;
    }

    this.city = city;
    const citySlug = this.resolveCitySlug(city);
    const cityLabel = city.displayName || city.name;
    const cityCanonicalPath = this.getCityCanonicalPath(city, duplicates);

    if (secondSeg.toLowerCase() === 'malls') {
      const requested = `/${citySeg}/${secondSeg}`;
      if (requested !== cityCanonicalPath) {
        this.router.navigateByUrl(cityCanonicalPath, { replaceUrl: true });
        return;
      }
      this.loadCityMalls(city, cityLabel, cityCanonicalPath, hasQueryFilters);
      return;
    }

    // Try Mall first, then Category
    this.subs.add(
      this.mallService
        .getMallOverview(secondSeg, { city: city.name })
        .pipe(catchError(() => of(null)))
        .subscribe((mall) => {
          if (mall) {
            const mallSlug = mall.slug || normalizeSlug(mall.name);
            const canonicalMallPath = buildMallCanonicalPath(citySlug, mallSlug);
            const requested = `/${citySeg}/${secondSeg}`;
            if (requested !== canonicalMallPath) {
              this.router.navigateByUrl(canonicalMallPath, { replaceUrl: true });
              return;
            }
            this.loadMallDetail(city, cityLabel, cityCanonicalPath, mall, canonicalMallPath, hasQueryFilters);
            return;
          }

          this.loadCityCategory(city, citySlug, cityLabel, cityCanonicalPath, secondSeg, hasQueryFilters);
        }),
    );
  }

  private handleThreeSegments(
    cities: CityDTO[],
    duplicates: Set<string>,
    seg1: string,
    seg2: string,
    seg3: string,
    hasQueryFilters: boolean,
  ): void {
    // 1) Disambiguated region path /:country/:state/:city
    const regionCity = cities.find((c) => {
      const country = buildCountrySlug(c.countryCode);
      const state = normalizeSlug(c.state) || 'state';
      return (
        country === normalizeSlug(seg1) &&
        state === normalizeSlug(seg2) &&
        this.matchesSegment([c.slug, c.name, c.displayName, ...(c.aliases ?? [])], seg3)
      );
    });
    if (regionCity) {
      const canonical = this.getCityCanonicalPath(regionCity, duplicates);
      const requested = `/${seg1}/${seg2}/${seg3}`;
      if (requested !== canonical) {
        this.router.navigateByUrl(canonical, { replaceUrl: true });
        return;
      }
      this.loadCityMalls(regionCity, regionCity.displayName || regionCity.name, canonical, hasQueryFilters);
      return;
    }

    const city = this.findCityBySegment(cities, seg1);
    if (!city) {
      this.renderNotFound('City not found', `No active city matches "${seg1}".`, `/${seg1}/${seg2}/${seg3}`);
      return;
    }
    this.city = city;
    const citySlug = this.resolveCitySlug(city);
    const cityLabel = city.displayName || city.name;
    const cityCanonicalPath = this.getCityCanonicalPath(city, duplicates);

    // 2) /:citySlug/brands/:brandSlug
    if (seg2.toLowerCase() === 'brands') {
      const cityId = city.id || city._id || citySlug;
      this.subs.add(
        this.brandService
          .getCityBrandBranches(cityId, seg3)
          .pipe(catchError(() => of(null)))
          .subscribe((res) => {
            if (!res?.brand) {
              this.renderNotFound(
                'Brand not found',
                `Brand "${seg3}" could not be found in ${cityLabel}.`,
                `/${seg1}/brands/${seg3}`,
              );
              return;
            }
            const canonicalBrandPath = buildCityBrandCanonicalPath(citySlug, res.brand.slug);
            const requested = `/${seg1}/${seg2}/${seg3}`;
            if (requested !== canonicalBrandPath) {
              this.router.navigateByUrl(canonicalBrandPath, { replaceUrl: true });
              return;
            }
            this.brand = res.brand;
            this.brandBranches = res.branches || [];
            this.breadcrumbs = [
              { name: 'Home', path: '/' },
              { name: `${cityLabel} Malls`, path: cityCanonicalPath },
              { name: res.brand.name, path: canonicalBrandPath },
            ];
            this.viewMode = 'brand';
            this.seo.updatePageSeo({
              title: `${res.brand.name} Stores in ${cityLabel} | MallCity`,
              description: `Explore ${this.brandBranches.length} verified ${res.brand.name} outlets and hours in ${cityLabel}.`,
              canonicalPath: canonicalBrandPath,
              robots: hasQueryFilters || this.brandBranches.length === 0 ? 'noindex, follow' : 'index, follow',
              breadcrumbs: this.breadcrumbs,
            });
          }),
      );
      return;
    }

    // 3) /:citySlug/:mallSlug/:shopSlug
    this.subs.add(
      this.mallService
        .getMallOverview(seg2, { city: city.name })
        .pipe(catchError(() => of(null)))
        .subscribe((mall) => {
          if (!mall) {
            this.renderNotFound(
              'Mall not found',
              `Mall "${seg2}" was not found or has been archived in ${cityLabel}.`,
              `/${seg1}/${seg2}/${seg3}`,
            );
            return;
          }
          const mallId = mall.id || mall._id;
          this.subs.add(
            this.shopService
              .getShopDetail(seg3, mallId ? { mallId } : {})
              .pipe(catchError(() => of(null)))
              .subscribe((detail) => {
                if (!detail?.shop) {
                  this.renderNotFound(
                    'Outlet not found',
                    `Outlet "${seg3}" at ${mall.name} is unavailable or archived.`,
                    `/${seg1}/${seg2}/${seg3}`,
                  );
                  return;
                }
                const mallSlug = mall.slug || normalizeSlug(mall.name);
                const shopSlug = detail.shop.slug || normalizeSlug(detail.shop.name);
                const canonicalShopPath = buildShopCanonicalPath(citySlug, mallSlug, shopSlug);
                const requested = `/${seg1}/${seg2}/${seg3}`;
                if (requested !== canonicalShopPath) {
                  this.router.navigateByUrl(canonicalShopPath, { replaceUrl: true });
                  return;
                }

                this.mall = detail.mall || mall;
                this.shop = detail.shop;
                this.brand = detail.brand || null;
                this.directionsUrl = detail.directionsUrl || resolveMallDirectionsUrl(this.mall);
                const mallPath = buildMallCanonicalPath(citySlug, mallSlug);
                this.breadcrumbs = [
                  { name: 'Home', path: '/' },
                  { name: `${cityLabel} Malls`, path: cityCanonicalPath },
                  { name: this.mall.name, path: mallPath },
                  { name: detail.shop.name, path: canonicalShopPath },
                ];
                this.viewMode = 'shop';

                const canonicalUrl = toAbsoluteUrl(this.seo.getOrigin(), canonicalShopPath);
                const outletJsonLd = buildOutletJsonLd(detail.shop, this.mall, detail.brand, canonicalUrl);
                this.seo.updatePageSeo({
                  title: `${detail.shop.name} at ${this.mall.name}, ${cityLabel} | MallCity`,
                  description: `${detail.shop.name} (${detail.shop.shopType}) on Floor ${detail.shop.floorNo} at ${this.mall.name}, ${cityLabel}. ${this.formatShopStatus(detail.shop)}.`,
                  canonicalPath: canonicalShopPath,
                  robots: hasQueryFilters ? 'noindex, follow' : 'index, follow',
                  ogType: 'place',
                  breadcrumbs: this.breadcrumbs,
                  jsonLdBlocks: [outletJsonLd],
                });
              }),
          );
        }),
    );
  }

  private loadCityMalls(
    city: CityDTO,
    cityLabel: string,
    canonicalPath: string,
    hasQueryFilters: boolean,
  ): void {
    this.city = city;
    this.subs.add(
      this.mallService
        .getAllMalls(city.name, false, city.id || city._id)
        .pipe(catchError(() => of([] as MallDTO[])))
        .subscribe((malls) => {
          this.cityMalls = malls || [];
          this.breadcrumbs = [
            { name: 'Home', path: '/' },
            { name: `${cityLabel} Malls`, path: canonicalPath },
          ];
          this.viewMode = 'cityMalls';
          this.seo.updatePageSeo({
            title: `Malls in ${cityLabel}, ${city.state} | MallCity`,
            description: `Discover ${this.cityMalls.length} verified shopping malls, opening hours, and stores in ${cityLabel}, ${city.state}.`,
            canonicalPath,
            robots: hasQueryFilters || this.cityMalls.length === 0 ? 'noindex, follow' : 'index, follow',
            breadcrumbs: this.breadcrumbs,
          });
        }),
    );
  }

  private loadMallDetail(
    city: CityDTO,
    cityLabel: string,
    cityCanonicalPath: string,
    mall: MallDTO,
    canonicalMallPath: string,
    hasQueryFilters: boolean,
  ): void {
    this.mall = mall;
    this.directionsUrl = resolveMallDirectionsUrl(mall);
    const mallId = mall.id || mall._id || '';
    this.subs.add(
      this.shopService
        .getShopsPaged({ mallId, page: 1, limit: 50 })
        .pipe(catchError(() => of({ items: [] as ShopDTO[], total: 0, page: 1, limit: 50, totalPages: 1 })))
        .subscribe((paged) => {
          this.mallShops = paged.items || [];
          this.breadcrumbs = [
            { name: 'Home', path: '/' },
            { name: `${cityLabel} Malls`, path: cityCanonicalPath },
            { name: mall.name, path: canonicalMallPath },
          ];
          this.viewMode = 'mall';

          const canonicalUrl = toAbsoluteUrl(this.seo.getOrigin(), canonicalMallPath);
          const shoppingCenterJsonLd = buildShoppingCenterJsonLd(mall, canonicalUrl);
          const address = formatAddressSummary(mall.addressDetails, mall.address);
          this.seo.updatePageSeo({
            title: `${mall.name}, ${cityLabel} — Stores, Hours & Directions | MallCity`,
            description: `${mall.name} in ${cityLabel}${address ? ` (${address})` : ''}. ${this.mallShops.length} stores and live opening hours.`,
            canonicalPath: canonicalMallPath,
            robots: hasQueryFilters ? 'noindex, follow' : 'index, follow',
            ogType: 'place',
            breadcrumbs: this.breadcrumbs,
            jsonLdBlocks: [shoppingCenterJsonLd],
          });
        }),
    );
  }

  private loadCityCategory(
    city: CityDTO,
    citySlug: string,
    cityLabel: string,
    cityCanonicalPath: string,
    catSeg: string,
    hasQueryFilters: boolean,
  ): void {
    this.subs.add(
      forkJoin({
        categories: this.categoryService.listCategories().pipe(catchError(() => of([] as CategoryDTO[]))),
      }).subscribe(({ categories }) => {
        const matchedCat = categories.find((c) =>
          this.matchesSegment([c.slug, c.name, ...(c.aliases ?? [])], catSeg),
        );
        if (!matchedCat) {
          this.renderNotFound(
            'Mall or Category Not Found',
            `No mall or category matches "${catSeg}" in ${cityLabel}.`,
            `/${citySlug}/${catSeg}`,
          );
          return;
        }
        const canonicalCatPath = buildCityCategoryCanonicalPath(citySlug, matchedCat.slug);
        if (`/${citySlug}/${catSeg}` !== canonicalCatPath) {
          this.router.navigateByUrl(canonicalCatPath, { replaceUrl: true });
          return;
        }
        this.category = matchedCat;
        this.subs.add(
          this.shopService
            .getShopsPaged({ city: city.name, category: matchedCat.slug, page: 1, limit: 50 })
            .pipe(catchError(() => of({ items: [] as ShopDTO[], total: 0, page: 1, limit: 50, totalPages: 1 })))
            .subscribe((paged) => {
              this.categoryShops = paged.items || [];
              this.breadcrumbs = [
                { name: 'Home', path: '/' },
                { name: `${cityLabel} Malls`, path: cityCanonicalPath },
                { name: matchedCat.name, path: canonicalCatPath },
              ];
              this.viewMode = 'category';
              this.seo.updatePageSeo({
                title: `${matchedCat.name} Stores in ${cityLabel} | MallCity`,
                description: `Browse ${this.categoryShops.length} verified ${matchedCat.name} stores across malls in ${cityLabel}.`,
                canonicalPath: canonicalCatPath,
                robots: hasQueryFilters || this.categoryShops.length === 0 ? 'noindex, follow' : 'index, follow',
                breadcrumbs: this.breadcrumbs,
              });
            }),
        );
      }),
    );
  }

  private renderNotFound(title: string, message: string, path: string): void {
    this.viewMode = 'notFound';
    this.notFoundTitle = title;
    this.notFoundMessage = message;
    this.breadcrumbs = [
      { name: 'Home', path: '/' },
      { name: 'Malls', path: '/malls' },
    ];
    this.seo.updatePageSeo({
      title: `${title} | MallCity`,
      description: message,
      canonicalPath: path,
      robots: 'noindex, nofollow',
      breadcrumbs: this.breadcrumbs,
    });
  }

  private findCityBySegment(cities: CityDTO[], segment: string): CityDTO | undefined {
    return cities.find((c) => this.matchesSegment([c.slug, c.name, c.displayName, ...(c.aliases ?? [])], segment));
  }

  private matchesSegment(candidates: Array<string | undefined>, seg: string): boolean {
    const slug = normalizeSlug(seg);
    const norm = normalizeCityText(seg.replace(/-/g, ' '));
    return candidates.some(
      (c) => typeof c === 'string' && c.trim() !== '' && (normalizeSlug(c) === slug || normalizeCityText(c) === norm),
    );
  }

  private computeDuplicateCityNames(cities: CityDTO[]): Set<string> {
    const counts = new Map<string, number>();
    for (const c of cities) {
      const k = normalizeCityText(c.name);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [k, count] of counts.entries()) {
      if (count > 1) dups.add(k);
    }
    return dups;
  }

  private getCityCanonicalPath(city: CityDTO, duplicates: Set<string>): string {
    return buildCityCanonicalPath(city, duplicates.has(normalizeCityText(city.name)));
  }

  resolveCitySlug(city: CityDTO): string {
    return city.slug || normalizeSlug(city.name);
  }

  buildMallLink(mall: MallDTO): string {
    const citySlug = this.city ? this.resolveCitySlug(this.city) : normalizeSlug(mall.city);
    return buildMallCanonicalPath(citySlug, mall.slug || normalizeSlug(mall.name));
  }

  buildShopLink(shop: ShopDTO): string {
    const citySlug = this.city ? this.resolveCitySlug(this.city) : normalizeSlug(shop.city);
    const mallSlug = this.mall?.slug || normalizeSlug(this.mall?.name || shop.mallName);
    return buildShopCanonicalPath(citySlug, mallSlug, shop.slug || normalizeSlug(shop.name));
  }

  formatMallAddress(mall: MallDTO): string {
    return formatAddressSummary(mall.addressDetails, mall.address);
  }

  formatMallStatus(mall: MallDTO): string {
    return mall.openingStatus ? formatOpeningStatusLabel(mall.openingStatus) : 'Hours unverified';
  }

  formatShopStatus(shop: ShopDTO): string {
    return shop.openingStatus ? formatOpeningStatusLabel(shop.openingStatus) : 'Hours unverified';
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
