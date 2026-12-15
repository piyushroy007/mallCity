import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import {
  BreadcrumbItemDTO,
  buildCityCanonicalPath,
  CatalogCoverage,
  formatAddressSummary,
  formatOpeningStatusLabel,
  MallDTO,
  normalizeSlug,
  PaginationMetaDTO,
  resolveMallDirectionsUrl,
} from '@mallcity/shared';
import { getPagedMalls } from '../../shared/store/mall/mall.actions';
import {
  selectMallError,
  selectMallLoading,
  selectPagedMalls,
  selectPagedMallsMeta,
} from '../../shared/store/mall/mall.selectors';
import { ToastrService } from 'ngx-toastr';
import { RecentHistoryService } from '../../core/services/recent-history.service';
import { SeoService } from '../../core/services/seo.service';

@Component({
  selector: 'app-mall-list',
  templateUrl: './mall-list.component.html',
  styleUrls: ['./mall-list.component.scss'],
})
export class MallListComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private store = inject(Store);
  private toastr = inject(ToastrService);
  private history = inject(RecentHistoryService);
  private seo = inject(SeoService);
  breadcrumbs: BreadcrumbItemDTO[] = [
    { name: 'Home', path: '/' },
    { name: 'Malls', path: '/malls' },
  ];

  selectedCity = '';
  searchQuery = '';
  openNow = false;
  atTime = '';
  sortBy: 'name' | 'stores' = 'name';
  page = 1;
  limit = 12;
  private lastFilterSignature = '';

  malls$: Observable<MallDTO[]> = this.store.select(selectPagedMalls);
  meta$: Observable<PaginationMetaDTO> = this.store.select(selectPagedMallsMeta);
  loading$: Observable<boolean> = this.store.select(selectMallLoading);
  error$: Observable<string | null> = this.store.select(selectMallError);

  get hasActiveFilters(): boolean {
    return Boolean(this.searchQuery.trim() || this.openNow || this.sortBy !== 'name');
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.selectedCity = params['city'] || '';
      this.searchQuery = params['q'] || '';
      this.openNow = params['openNow'] === 'true';
      this.atTime = params['at'] || '';
      this.sortBy = params['sort'] === 'stores' ? 'stores' : 'name';

      const signature = [
        this.selectedCity,
        this.searchQuery.trim(),
        this.openNow,
        this.atTime,
        this.sortBy,
      ].join('|');
      const filtersChanged = this.lastFilterSignature !== '' && this.lastFilterSignature !== signature;
      this.lastFilterSignature = signature;

      this.page = filtersChanged ? 1 : Math.max(1, Number(params['page']) || 1);
      const rawLimit = Number(params['limit']);
      this.limit =
        Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 12;

      this.updateSeoMetadata();
      this.fetchMalls();
    });
  }

  private updateSeoMetadata(): void {
    const cityName = this.selectedCity.trim();
    const citySlug = cityName ? normalizeSlug(cityName) : '';
    const canonicalPath = citySlug
      ? buildCityCanonicalPath({ name: cityName, slug: citySlug, state: 'india', countryCode: 'IN' }, false)
      : '/malls';

    this.breadcrumbs = cityName
      ? [
          { name: 'Home', path: '/' },
          { name: `${cityName} Malls`, path: canonicalPath },
        ]
      : [
          { name: 'Home', path: '/' },
          { name: 'Malls', path: '/malls' },
        ];

    this.seo.updatePageSeo({
      title: cityName ? `Malls in ${cityName} | MallCity` : 'All Verified Malls | MallCity',
      description: cityName
        ? `Explore verified shopping malls, store directories, and live opening hours in ${cityName}.`
        : 'Browse verified shopping malls, opening hours, and directions across cities on MallCity.',
      canonicalPath,
      robots: this.hasActiveFilters ? 'noindex, follow' : 'index, follow',
      breadcrumbs: this.breadcrumbs,
    });
  }

  fetchMalls(): void {
    this.store.dispatch(
      getPagedMalls({
        filters: {
          cityName: this.selectedCity,
          ...(this.searchQuery.trim() ? { q: this.searchQuery.trim() } : {}),
          ...(this.openNow ? { openNow: true } : {}),
          ...(this.atTime ? { at: this.atTime } : {}),
          sort: this.sortBy,
          page: this.page,
          limit: this.limit,
        },
      }),
    );
  }

  onSearchSubmit(): void {
    this.syncQuery({ q: this.searchQuery.trim() || null, page: 1 });
  }

  onSearchInput(val: string): void {
    this.searchQuery = val;
    this.syncQuery({ q: val.trim() || null, page: 1 });
  }

  toggleOpenNow(): void {
    this.openNow = !this.openNow;
    this.syncQuery({ openNow: this.openNow ? 'true' : null, page: 1 });
  }

  onSortChange(next: string): void {
    this.sortBy = next === 'stores' ? 'stores' : 'name';
    this.syncQuery({ sort: this.sortBy === 'name' ? null : this.sortBy, page: 1 });
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.openNow = false;
    this.sortBy = 'name';
    this.syncQuery({ q: null, openNow: null, sort: null, page: 1 });
  }

  onPageChange(event: PageEvent): void {
    this.syncQuery({
      page: event.pageIndex + 1,
      limit: event.pageSize,
    });
  }

  navigateToShops(mall: MallDTO): void {
    this.history.recordMallView(mall);
    this.router.navigate(['/shops'], {
      queryParams: {
        mallId: mall.id || mall._id,
        mallName: mall.name,
      },
    });
  }

  navigateToOverview(mall: MallDTO): void {
    this.history.recordMallView(mall);
    this.router.navigate(['/malls', mall.slug || mall.id || mall._id], {
      ...(mall.city ? { queryParams: { city: mall.city } } : {}),
    });
  }

  formatAddress(mall: MallDTO): string {
    if (mall.addressDetails?.street) {
      return formatAddressSummary(mall.addressDetails) || mall.address;
    }
    return mall.address;
  }

  formatMallContent(mall: MallDTO): string {
    if (mall.status === 'TEMPORARILY_CLOSED') {
      const reason = mall.closureReason ? `Reason: ${mall.closureReason}` : 'Maintenance in progress';
      const reopen = mall.reopenAt ? ` · Reopens ${String(mall.reopenAt).slice(0, 10)}` : '';
      return `Temporarily closed (${reason}${reopen}). ${mall.description || ''}`.trim();
    }
    return mall.description || 'Explore stores, dining, and directory details inside.';
  }

  coverageLabel(coverage?: CatalogCoverage): string {
    if (coverage === 'verified') return 'Verified catalog';
    if (coverage === 'partial') return 'Partial catalog';
    return 'Coverage unknown';
  }

  openStatusLabel(mall: MallDTO): string {
    return formatOpeningStatusLabel(mall.openingStatus, mall.status);
  }

  directionsLink(mall: MallDTO): string | undefined {
    return resolveMallDirectionsUrl(mall);
  }

  toggleLike(mall: MallDTO): void {
    this.toastr.info(`Added ${mall.name} to favorites!`);
  }

  shareMall(mall: MallDTO): void {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      this.toastr.success('Link copied to clipboard!');
    }
  }

  private syncQuery(patch: Record<string, string | number | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
    });
  }
}
