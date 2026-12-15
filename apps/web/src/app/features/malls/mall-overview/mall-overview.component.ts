import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Subscription } from 'rxjs';
import {
  buildDefaultFloors,
  DatedExceptionDTO,
  formatAddressSummary,
  MallDTO,
  MallFloorDTO,
  normalizeAndSortFloors,
  normalizeFloorCode,
  PagedResponseDTO,
  ShopDTO,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { MallService } from '../../../core/services/mall.service';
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
  private shopService = inject(ShopService);
  private history = inject(RecentHistoryService);
  private toastr = inject(ToastrService);
  private subs = new Subscription();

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

  ngOnInit(): void {
    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        this.slugOrId = params.get('slugOrId') || '';
        this.cityHint = this.route.snapshot.queryParamMap.get('city') || '';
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
      .getMallOverview(this.slugOrId, { ...(this.cityHint ? { city: this.cityHint } : {}) })
      .subscribe({
        next: (mall) => {
          this.mall = mall;
          this.loading = false;
          this.orderedFloors = normalizeAndSortFloors(
            mall.floors && mall.floors.length > 0
              ? mall.floors
              : buildDefaultFloors(mall.noOffloor || 1),
          ).floors;
          this.history.recordMallView(mall);
          this.loadOutlets();
        },
        error: (err) => {
          this.loading = false;
          if (err?.status === 404) {
            this.notFound = true;
          } else {
            this.errorBanner = err?.error?.message || 'Unable to load mall details.';
          }
        },
      });
  }

  loadOutlets(): void {
    const mallId = this.mall?.id || this.mall?._id;
    if (!mallId) return;

    this.shopService
      .getShopsPaged({ mallId, page: this.page, limit: this.limit })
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
    const status = this.mall?.openingStatus?.status;
    if (this.mall?.status === 'TEMPORARILY_CLOSED' || status === 'TEMPORARILY_CLOSED') {
      return 'Temporarily closed';
    }
    if (status === 'OPEN') return 'Open now';
    if (status === 'CLOSED') return 'Closed';
    return 'Hours unavailable';
  }

  formatIntervals(daySchedule: WeekdayScheduleDTO): string {
    if (daySchedule.isClosed || daySchedule.intervals.length === 0) {
      return 'Closed';
    }
    return daySchedule.intervals
      .map((i) => `${i.open}–${i.close}${i.endsNextDay ? ' (+1d)' : ''}`)
      .join(', ');
  }

  formatException(ex: DatedExceptionDTO): string {
    const intervals = ex.intervals ?? [];
    if (ex.isClosed || intervals.length === 0) {
      return ex.reason ? `${ex.reason} · Closed` : 'Closed';
    }
    const hrs = intervals.map((i) => `${i.open}–${i.close}`).join(', ');
    return ex.reason ? `${ex.reason} · ${hrs}` : hrs;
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
