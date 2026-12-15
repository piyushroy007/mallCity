import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { getPagedMalls } from '../../shared/store/mall/mall.actions';
import {
  selectMallLoading,
  selectPagedMalls,
  selectPagedMallsMeta,
} from '../../shared/store/mall/mall.selectors';
import { MallDTO, PaginationMetaDTO } from '@mallcity/shared';
import { ToastrService } from 'ngx-toastr';
import { RecentHistoryService } from '../../core/services/recent-history.service';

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

  selectedCity = '';
  page = 1;
  limit = 12;
  private hasLoadedOnce = false;

  malls$: Observable<MallDTO[]> = this.store.select(selectPagedMalls);
  meta$: Observable<PaginationMetaDTO> = this.store.select(selectPagedMallsMeta);
  loading$: Observable<boolean> = this.store.select(selectMallLoading);

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      const nextCity = params['city'] || '';
      const cityChanged = this.hasLoadedOnce && nextCity !== this.selectedCity;
      this.selectedCity = nextCity;
      this.page = cityChanged ? 1 : Math.max(1, Number(params['page']) || 1);
      const rawLimit = Number(params['limit']);
      this.limit =
        Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 12;
      this.hasLoadedOnce = true;

      this.store.dispatch(
        getPagedMalls({
          filters: {
            cityName: this.selectedCity,
            page: this.page,
            limit: this.limit,
          },
        }),
      );
    });
  }

  onPageChange(event: PageEvent): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        page: event.pageIndex + 1,
        limit: event.pageSize,
      },
      queryParamsHandling: 'merge',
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

  formatMallContent(mall: MallDTO): string {
    if (mall.status === 'TEMPORARILY_CLOSED') {
      const reason = mall.closureReason ? `Reason: ${mall.closureReason}` : 'Maintenance in progress';
      const reopen = mall.reopenAt ? ` · Reopens ${String(mall.reopenAt).slice(0, 10)}` : '';
      return `Temporarily closed (${reason}${reopen}). ${mall.description || ''}`.trim();
    }
    return mall.description || '';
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
}
