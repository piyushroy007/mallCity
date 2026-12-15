import { Component, EventEmitter, OnDestroy, OnInit, Output, inject } from '@angular/core';
import { Actions, ofType } from '@ngrx/effects';
import { Subscription } from 'rxjs';
import { DashboardSummaryDTO, OperationalMetricsDTO } from '@mallcity/shared';
import { AdminOpsService } from '../../../../core/services/admin-ops.service';
import {
  addCityNameSuccess,
  updateCitySuccess,
} from '../../../../shared/store/city/city.actions';
import {
  addMallSuccess,
  archiveMallSuccess,
  restoreMallSuccess,
  updateMallSuccess,
} from '../../../../shared/store/mall/mall.actions';
import {
  addShopSuccess,
  archiveShopSuccess,
  restoreShopSuccess,
  updateShopSuccess,
} from '../../../../shared/store/shop/shop.actions';

export type DashboardTargetTab = 'cities' | 'malls' | 'stores' | 'categories' | 'brands';
export type StatusPresetFilter = 'ALL' | 'ACTIVE' | 'DRAFT' | 'TEMPORARILY_CLOSED' | 'ARCHIVED';

export interface DashboardNavigationEvent {
  tab: DashboardTargetTab;
  statusFilter?: StatusPresetFilter;
}

@Component({
  selector: 'app-admin-overview-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
})
export class DashboardComponent implements OnInit, OnDestroy {
  private adminOps = inject(AdminOpsService);
  private actions$ = inject(Actions);
  private subs = new Subscription();

  summary: DashboardSummaryDTO | null = null;
  opsMetrics: OperationalMetricsDTO | null = null;
  loading = false;
  errorBanner: string | null = null;

  @Output() navigateTo = new EventEmitter<DashboardNavigationEvent>();

  ngOnInit(): void {
    this.loadSummary();
    this.subs.add(
      this.adminOps.summaryRefresh$.subscribe(() => {
        this.loadSummary();
      }),
    );
    this.subs.add(
      this.actions$
        .pipe(
          ofType(
            addCityNameSuccess,
            updateCitySuccess,
            addMallSuccess,
            updateMallSuccess,
            archiveMallSuccess,
            restoreMallSuccess,
            addShopSuccess,
            updateShopSuccess,
            archiveShopSuccess,
            restoreShopSuccess,
          ),
        )
        .subscribe(() => {
          this.loadSummary();
        }),
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  loadSummary(): void {
    this.loading = true;
    this.errorBanner = null;
    this.adminOps.getDashboardSummary().subscribe({
      next: (data) => {
        this.summary = data;
        this.loading = false;
      },
      error: (err) => {
        this.errorBanner = err.error?.message || 'Unable to load dashboard summary';
        this.loading = false;
      },
    });
    this.adminOps.getOperationalMetrics().subscribe({
      next: (metrics) => {
        this.opsMetrics = metrics;
      },
      error: () => {
        // Keep dashboard summary resilient even if optional metrics endpoint fails
      },
    });
  }

  jump(tab: DashboardTargetTab, statusFilter?: StatusPresetFilter): void {
    this.navigateTo.emit({ tab, statusFilter });
  }
}
