import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  BrandDTO,
  DatedExceptionDTO,
  formatAddressSummary,
  formatAudienceLabel,
  formatCuisineLabel,
  formatScheduleException,
  formatScheduleIntervals,
  MallDTO,
  MallFloorDTO,
  normalizeFloorCode,
  ShopDetailResponseDTO,
  ShopDTO,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { ShopService } from '../../../core/services/shop.service';

@Component({
  selector: 'app-shop-detail',
  templateUrl: './shop-detail.component.html',
  styleUrls: ['./shop-detail.component.scss'],
})
export class ShopDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private shopService = inject(ShopService);
  private toastr = inject(ToastrService);
  private subs = new Subscription();

  shop: ShopDTO | null = null;
  mall?: MallDTO;
  brand?: BrandDTO;
  directionsUrl?: string;

  loading = true;
  notFound = false;
  errorBanner: string | null = null;
  copiedLink = false;

  private slugOrId = '';
  private mallIdHint = '';
  private returnUrl = '';

  ngOnInit(): void {
    const state = window.history.state as { returnUrl?: string } | null;
    this.returnUrl = typeof state?.returnUrl === 'string' ? state.returnUrl : '';

    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        this.slugOrId = params.get('slugOrId') || '';
        this.mallIdHint = this.route.snapshot.queryParamMap.get('mallId') || '';
        this.loadDetail();
      }),
    );
  }

  loadDetail(): void {
    if (!this.slugOrId) {
      this.loading = false;
      this.notFound = true;
      return;
    }

    this.loading = true;
    this.notFound = false;
    this.errorBanner = null;

    const atParam = this.route.snapshot.queryParamMap.get('at') || undefined;
    this.shopService
      .getShopDetail(this.slugOrId, {
        ...(this.mallIdHint ? { mallId: this.mallIdHint } : {}),
        ...(atParam ? { at: atParam } : {}),
      })
      .subscribe({
        next: (detail: ShopDetailResponseDTO) => {
          this.shop = detail.shop;
          this.mall = detail.mall;
          this.brand = detail.brand;
          this.directionsUrl = detail.directionsUrl;
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          if (err?.status === 404) {
            this.notFound = true;
          } else {
            this.errorBanner = err?.error?.message || 'Unable to load outlet details.';
          }
        },
      });
  }

  get phoneNumber(): string {
    return (this.shop?.contact?.phone || this.shop?.contactNumber || '').trim();
  }

  get emailAddress(): string {
    return (this.shop?.contact?.email || '').trim();
  }

  get websiteUrl(): string {
    return (this.shop?.contact?.website || this.brand?.website || '').trim();
  }

  get formattedAddress(): string {
    const mallSummary = this.mall
      ? formatAddressSummary(this.mall.addressDetails, this.mall.address)
      : '';
    return this.shop?.address?.trim() || mallSummary;
  }

  get resolvedFloors(): Array<{ code: string; label: string }> {
    if (!this.shop) return [];
    const rawCodes =
      Array.isArray(this.shop.floorCodes) && this.shop.floorCodes.length > 0
        ? this.shop.floorCodes
        : this.shop.floorNo
          ? [this.shop.floorNo]
          : [];
    const mallFloors: MallFloorDTO[] = this.mall?.floors || [];
    return rawCodes.map((raw) => {
      const code = normalizeFloorCode(raw);
      const matched = mallFloors.find((f) => normalizeFloorCode(f.code) === code);
      return {
        code,
        label: matched && matched.name !== code ? `${code} · ${matched.name}` : code,
      };
    });
  }

  get openStatusLabel(): string {
    const status = this.shop?.openingStatus?.status;
    if (
      this.shop?.status === 'TEMPORARILY_CLOSED' ||
      this.mall?.status === 'TEMPORARILY_CLOSED' ||
      status === 'TEMPORARILY_CLOSED'
    ) {
      return 'Temporarily closed';
    }
    if (status === 'OPEN') return 'Open now';
    if (status === 'CLOSED') return 'Closed';
    return 'Hours unavailable';
  }

  get usesInheritedHours(): boolean {
    return this.shop?.hoursMode !== 'OVERRIDE' && Boolean(this.mall?.openingHours?.length);
  }

  get effectiveWeeklyHours(): WeekdayScheduleDTO[] {
    if (this.shop?.hoursMode === 'OVERRIDE' && this.shop.openingHours?.length) {
      return this.shop.openingHours;
    }
    return this.shop?.openingHours?.length
      ? this.shop.openingHours
      : this.mall?.openingHours || [];
  }

  get effectiveExceptions(): DatedExceptionDTO[] {
    if (this.shop?.exceptions?.length) {
      return this.shop.exceptions;
    }
    return this.mall?.exceptions || [];
  }

  formatIntervals(day: WeekdayScheduleDTO): string {
    return formatScheduleIntervals(day);
  }

  formatException(ex: DatedExceptionDTO): string {
    return formatScheduleException(ex);
  }

  audienceLabel(code: string): string {
    return formatAudienceLabel(code);
  }

  cuisineLabel(slug: string): string {
    return formatCuisineLabel(slug);
  }

  navigateToFloor(code: string): void {
    const mallId = this.shop?.mallId || this.mall?.id || this.mall?._id;
    this.router.navigate(['/shops'], {
      queryParams: {
        ...(mallId ? { mallId } : {}),
        ...(this.shop?.mallName || this.mall?.name
          ? { mallName: this.shop?.mallName || this.mall?.name }
          : {}),
        floor: normalizeFloorCode(code),
      },
    });
  }

  backToDirectory(): void {
    if (this.returnUrl && this.returnUrl.startsWith('/')) {
      this.router.navigateByUrl(this.returnUrl);
      return;
    }
    const mallId = this.shop?.mallId || this.mall?.id || this.mall?._id;
    const mallName = this.shop?.mallName || this.mall?.name;
    this.router.navigate(['/shops'], {
      queryParams: {
        ...(mallId ? { mallId } : {}),
        ...(mallName ? { mallName } : {}),
      },
    });
  }

  shareOutlet(): void {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => undefined);
    }
    this.copiedLink = true;
    this.toastr.success('Outlet link copied to clipboard!');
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
