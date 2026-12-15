import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Store } from '@ngrx/store';
import { Subscription } from 'rxjs';
import {
  AudienceCode,
  CityDTO,
  formatAddressSummary,
  formatAudienceLabel,
  formatOpeningStatusLabel,
  MallDTO,
  RankedSearchMallDTO,
  ShoppingIntentSearchResponseDTO,
} from '@mallcity/shared';
import { SearchService } from '../../../core/services/search.service';
import { SeoService } from '../../../core/services/seo.service';
import { getCityList } from '../../../shared/store/city/city.actions';
import { selectCities } from '../../../shared/store/city/city.selectors';

@Component({
  selector: 'app-intent-search',
  templateUrl: './intent-search.component.html',
  styleUrls: ['./intent-search.component.scss'],
})
export class IntentSearchComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private store = inject(Store);
  private searchService = inject(SearchService);
  private seo = inject(SeoService);
  private subs = new Subscription();

  cities: CityDTO[] = [];
  queryDraft = '';
  query = '';
  selectedCity = '';
  onlyMatches = false;
  openNow = false;
  atTime = '';
  page = 1;
  limit = 20;

  overrideCategories: string[] = [];
  overrideAudiences: AudienceCode[] = [];
  overrideBrands: string[] = [];

  response: ShoppingIntentSearchResponseDTO | null = null;
  loading = false;
  errorBanner: string | null = null;

  ngOnInit(): void {
    this.store.dispatch(getCityList());
    this.subs.add(
      this.store.select(selectCities).subscribe((cities) => {
        this.cities = cities || [];
      }),
    );

    this.subs.add(
      this.route.queryParamMap.subscribe((qp) => {
        this.query = (qp.get('q') || '').trim();
        this.queryDraft = this.query;
        this.selectedCity = (qp.get('city') || '').trim();
        this.onlyMatches = qp.get('onlyMatches') === 'true';
        this.openNow = qp.get('openNow') === 'true';
        this.atTime = qp.get('at') || '';
        this.overrideCategories = qp.getAll('category').flatMap((v) => v.split(',')).filter(Boolean);
        this.overrideAudiences = qp
          .getAll('audience')
          .flatMap((v) => v.split(','))
          .map((a) => a.trim().toUpperCase())
          .filter((a): a is AudienceCode => a === 'MEN' || a === 'WOMEN' || a === 'KIDS');
        this.overrideBrands = qp.getAll('brand').flatMap((v) => v.split(',')).filter(Boolean);
        this.page = Math.max(1, Number(qp.get('page')) || 1);
        const rawLimit = Number(qp.get('limit'));
        this.limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 20;
        this.executeSearch();
      }),
    );
  }

  executeSearch(): void {
    this.seo.setNoIndex(
      this.query ? `Search: ${this.query} | MallCity` : 'Search Malls, Stores & Brands | MallCity',
      '/search',
      'Search malls, shops, and brands on MallCity.',
    );
    this.loading = true;
    this.errorBanner = null;
    this.searchService
      .searchIntent({
        ...(this.query ? { q: this.query } : {}),
        ...(this.selectedCity ? { city: this.selectedCity } : {}),
        ...(this.overrideCategories.length ? { category: this.overrideCategories } : {}),
        ...(this.overrideAudiences.length ? { audience: this.overrideAudiences } : {}),
        ...(this.overrideBrands.length ? { brand: this.overrideBrands } : {}),
        ...(this.onlyMatches ? { onlyMatches: true } : {}),
        ...(this.openNow ? { openNow: true } : {}),
        ...(this.atTime ? { at: this.atTime } : {}),
        page: this.page,
        limit: this.limit,
      })
      .subscribe({
        next: (res) => {
          this.loading = false;
          this.response = res;
        },
        error: (err) => {
          this.loading = false;
          this.errorBanner = err?.error?.message || 'Unable to evaluate shopping intent search.';
        },
      });
  }

  submitQuery(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: this.queryDraft.trim() || null,
        city: this.selectedCity || null,
        category: null,
        audience: null,
        brand: null,
        onlyMatches: this.onlyMatches ? 'true' : null,
        openNow: this.openNow ? 'true' : null,
        page: 1,
      },
      queryParamsHandling: 'merge',
    });
  }

  onCityChange(cityValue: string): void {
    this.selectedCity = cityValue;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { city: cityValue || null, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  selectAmbiguousCity(city: CityDTO): void {
    this.selectedCity = city.slug || city.name;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { city: this.selectedCity, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  toggleOnlyMatches(): void {
    this.onlyMatches = !this.onlyMatches;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { onlyMatches: this.onlyMatches ? 'true' : null, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  toggleOpenNow(): void {
    this.openNow = !this.openNow;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { openNow: this.openNow ? 'true' : null, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  removeCategoryChip(slug: string): void {
    const active = this.response?.parsedIntent.matchedCategorySlugs || [];
    const remaining = active.filter((c) => c !== slug);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { category: remaining.length > 0 ? remaining : null, q: remaining.length === 0 ? '' : this.query, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  removeAudienceChip(aud: AudienceCode): void {
    const active = this.response?.parsedIntent.audiences || [];
    const remaining = active.filter((a) => a !== aud);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        audience: remaining.length > 0 ? remaining : null,
        q: this.stripWordFromQuery(aud),
        page: 1,
      },
      queryParamsHandling: 'merge',
    });
  }

  private stripWordFromQuery(aud: AudienceCode): string {
    if (!this.query) return '';
    return this.query
      .replace(
        aud === 'KIDS'
          ? /\b(kids?|children(?:'s)?|childrens?|boys?|girls?)\b/gi
          : aud === 'WOMEN'
            ? /\b(women(?:'s)?|womens?|ladies)\b/gi
            : /\b(men(?:'s)?|mens?|gents)\b/gi,
        '',
      )
      .replace(/\s+/g, ' ')
      .trim();
  }

  clearCityChip(): void {
    this.onCityChange('');
  }

  onPageChange(event: PageEvent): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: event.pageIndex + 1, limit: event.pageSize },
      queryParamsHandling: 'merge',
    });
  }

  audienceLabel(code: AudienceCode): string {
    return formatAudienceLabel(code);
  }

  formatAddress(mall: MallDTO): string {
    return formatAddressSummary(mall.addressDetails, mall.address) || mall.city;
  }

  openStatusLabel(mall: MallDTO): string {
    return formatOpeningStatusLabel(mall.openingStatus, mall.status);
  }

  coverageLabel(mall: MallDTO): string {
    if (mall.coverage === 'verified') return 'Verified catalog';
    if (mall.coverage === 'partial') return 'Partial catalog';
    return 'Coverage unknown';
  }

  mallStoresQueryParams(item: RankedSearchMallDTO): Record<string, string | string[]> {
    const parsed = this.response?.parsedIntent;
    const params: Record<string, string | string[]> = {
      mallId: item.mall.id || item.mall._id || '',
      mallName: item.mall.name,
    };
    if (parsed?.matchedCategorySlugs.length) {
      params['category'] = parsed.matchedCategorySlugs;
    }
    if (parsed?.audiences.length) {
      params['audience'] = parsed.audiences;
    }
    if (parsed?.matchedBrandNames.length === 1) {
      params['brand'] = parsed.matchedBrandNames[0];
    }
    if (this.openNow || parsed?.openNow) {
      params['openNow'] = 'true';
    }
    if (this.atTime) {
      params['at'] = this.atTime;
    }
    return params;
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
