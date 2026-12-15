import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Subscription } from 'rxjs';
import {
  BreadcrumbItemDTO,
  buildCityCanonicalPath,
  buildDefaultFloors,
  buildMallCanonicalPath,
  buildShoppingCenterJsonLd,
  DatedExceptionDTO,
  formatAddressSummary,
  formatOpeningStatusLabel,
  formatScheduleException,
  formatScheduleIntervals,
  MallDTO,
  MallFloorDTO,
  normalizeAndSortFloors,
  normalizeFloorCode,
  normalizeSlug,
  PagedResponseDTO,
  resolveMallDirectionsUrl,
  ShopDTO,
  toAbsoluteUrl,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { MallService } from '../../../core/services/mall.service';
import { AnalyticsService } from '../../../core/services/analytics.service';
import { SeoService } from '../../../core/services/seo.service';
import { ShopService } from '../../../core/services/shop.service';
import { RecentHistoryService } from '../../../core/services/recent-history.service';

@Component({
  selector: 'app-mall-overview',
  templateUrl: './mall-overview.component.html',
  styleUrls: ['./mall-overview.component.scss'],
})
export class MallOverviewComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private mallService = inject(MallService);
  private analytics = inject(AnalyticsService);
  private shopService = inject(ShopService);
  private history = inject(RecentHistoryService);
  private seo = inject(SeoService);
  private toastr = inject(ToastrService);
  private subs = new Subscription();

  breadcrumbs: BreadcrumbItemDTO[] = [
    { name: 'Home', path: '/' },
    { name: 'Malls', path: '/malls' },
  ];

  mall: MallDTO | null = null;
  orderedFloors: MallFloorDTO[] = [];
  outlets: ShopDTO[] = [];
  totalOutlets = 0;
  page = 1;
  limit = 12;

  loading = true;
  notFound = false;
  errorBanner: string | null = null;
  private slugOrId = '';
  private cityHint = '';
  private atTime = '';

  ngOnInit(): void {
    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        this.slugOrId = params.get('slugOrId') || '';
        this.cityHint = this.route.snapshot.queryParamMap.get('city') || '';
        this.atTime = this.route.snapshot.queryParamMap.get('at') || '';
        this.page = Math.max(1, Number(this.route.snapshot.queryParamMap.get('page')) || 1);
        this.loadOverview();
      }),
    );
  }

  loadOverview(): void {
    if (!this.slugOrId) {
      this.loading = false;
      this.notFound = true;
      return;
    }

    this.loading = true;
    this.notFound = false;
    this.errorBanner = null;

    this.mallService
      .getMallOverview(this.slugOrId, {
        ...(this.cityHint ? { city: this.cityHint } : {}),
        ...(this.atTime ? { at: this.atTime } : {}),
      })
      .subscribe({
        next: (mall) => {
          this.mall = mall;
          this.loading = false;
          this.orderedFloors = normalizeAndSortFloors(
            mall.floors && mall.floors.length > 0
              ? mall.floors
              : buildDefaultFloors(mall.noOffloor || 1),
          ).floors;
          this.updateMallSeo(mall);
          this.analytics.trackEvent({
            eventType: 'mall_view',
            citySlug: normalizeSlug(mall.city || 'gurugram'),
            entityType: 'Mall',
            entityId: mall.id || mall._id,
          });
          this.history.recordMallView(mall);
          this.loadOutlets();
        },
        error: (err) => {
          this.loading = false;
          if (err?.status === 404 || err?.status === 410) {
            this.notFound = true;
            this.seo.setNoIndex('Mall Not Found | MallCity', `/malls/${this.slugOrId}`);
          } else {
            this.errorBanner = err?.error?.message || 'Unable to load mall details.';
          }
        },
      });
  }

  private updateMallSeo(mall: MallDTO): void {
    const citySlug = normalizeSlug(mall.city || 'gurugram');
    const mallSlug = mall.slug || normalizeSlug(mall.name);
    const cityPath = buildCityCanonicalPath(
      { name: mall.city, slug: citySlug, state: 'india', countryCode: 'IN' },
      false,
    );
    const canonicalPath = buildMallCanonicalPath(citySlug, mallSlug);
    const canonicalUrl = toAbsoluteUrl(this.seo.getOrigin(), canonicalPath);
    const address = formatAddressSummary(mall.addressDetails, mall.address);

    this.breadcrumbs = [
      { name: 'Home', path: '/' },
      { name: `${mall.city} Malls`, path: cityPath },
      { name: mall.name, path: canonicalPath },
    ];

    this.seo.updatePageSeo({
      title: `${mall.name}, ${mall.city} — Stores, Hours & Directions | MallCity`,
      description: `${mall.name} in ${mall.city}${address ? ` (${address})` : ''}. Explore verified stores, live hours, and directions.`,
      canonicalPath,
      robots: this.atTime || this.page > 1 ? 'noindex, follow' : 'index, follow',
      ogType: 'place',
      breadcrumbs: this.breadcrumbs,
      jsonLdBlocks: [buildShoppingCenterJsonLd(mall, canonicalUrl)],
    });
  }

  loadOutlets(): void {
    const mallId = this.mall?.id || this.mall?._id;
    if (!mallId) return;

    this.shopService
      .getShopsPaged({
        mallId,
        ...(this.atTime ? { at: this.atTime } : {}),
        page: this.page,
        limit: this.limit,
      })
      .subscribe({
        next: (res: PagedResponseDTO<ShopDTO>) => {
          this.outlets = res.items || [];
          this.totalOutlets = res.meta?.total ?? this.outlets.length;
        },
        error: () => {
          this.outlets = [];
        },
      });
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.limit = event.pageSize;
    this.loadOutlets();
  }

  floorOutletCount(code: string): number {
    const normalized = normalizeFloorCode(code);
    return this.mall?.floorCounts?.[normalized] ?? 0;
  }

  formattedAddress(): string {
    if (!this.mall) return '';
    if (this.mall.addressDetails?.street) {
      return formatAddressSummary(this.mall.addressDetails) || this.mall.address;
    }
    return this.mall.address;
  }

  openStatusLabel(): string {
    return formatOpeningStatusLabel(this.mall?.openingStatus, this.mall?.status);
  }

  shopStatusLabel(shop: ShopDTO): string {
    return formatOpeningStatusLabel(shop.openingStatus, shop.status, this.mall?.status);
  }

  get mallDirectionsUrl(): string | undefined {
    return resolveMallDirectionsUrl(this.mall);
  }

  formatIntervals(daySchedule: WeekdayScheduleDTO): string {
    return formatScheduleIntervals(daySchedule);
  }

  formatException(ex: DatedExceptionDTO): string {
    return formatScheduleException(ex);
  }

  navigateToFloor(code?: string): void {
    if (!this.mall) return;
    this.router.navigate(['/shops'], {
      queryParams: {
        mallId: this.mall.id || this.mall._id,
        mallName: this.mall.name,
        ...(code ? { floor: normalizeFloorCode(code) } : {}),
      },
    });
  }

  shareOverview(): void {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      this.toastr.success('Mall link copied to clipboard!');
    }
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
