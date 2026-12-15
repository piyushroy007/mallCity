import { Component, EventEmitter, Input, Output } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { MallDTO, PaginationMetaDTO } from '@mallcity/shared';

export type AdminMallStatusFilter = 'ALL' | 'ACTIVE' | 'TEMPORARILY_CLOSED' | 'DRAFT' | 'ARCHIVED';

export interface AdminListPageQuery {
  page: number;
  limit: number;
  status: AdminMallStatusFilter;
  q: string;
}

@Component({
  selector: 'app-mall-admin-list',
  templateUrl: './mall-list.component.html',
  styleUrls: ['./mall-list.component.scss'],
})
export class MallAdminListComponent {
  displayedColumns: string[] = ['image', 'name', 'city', 'noOffloor', 'status', 'actions'];
  dataSource = new MatTableDataSource<MallDTO>([]);
  searchQuery = '';
  statusFilter: AdminMallStatusFilter = 'ALL';
  page = 1;
  limit = 10;

  @Input() set mallListInput(value: MallDTO[]) {
    this.dataSource.data = value || [];
  }
  get mallListInput(): MallDTO[] {
    return this.dataSource.data;
  }

  @Input() paginationMeta: PaginationMetaDTO = {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  private _presetCounter = 0;
  @Input() set presetStatusFilter(value: {
    status: AdminMallStatusFilter;
    nonce: number;
  } | null) {
    if (value && value.nonce !== this._presetCounter) {
      this._presetCounter = value.nonce;
      this.statusFilter = value.status;
      this.page = 1;
      this.emitQuery();
    }
  }

  @Output() queryChange = new EventEmitter<AdminListPageQuery>();
  @Output() editMall = new EventEmitter<MallDTO>();
  @Output() manageFloors = new EventEmitter<MallDTO>();
  @Output() toggleArchive = new EventEmitter<MallDTO>();
  @Output() reopenMall = new EventEmitter<MallDTO>();
  @Output() publishMall = new EventEmitter<MallDTO>();
  @Output() verifyMall = new EventEmitter<{ mall: MallDTO; source: string }>();

  pendingVerifyId: string | null = null;
  verifySource = 'Field verification';

  private emitQuery(): void {
    this.queryChange.emit({
      page: this.page,
      limit: this.limit,
      status: this.statusFilter,
      q: this.searchQuery.trim(),
    });
  }

  applyFilter(resetPage = true): void {
    if (resetPage) {
      this.page = 1;
    }
    this.emitQuery();
  }

  setStatusFilter(next: AdminMallStatusFilter): void {
    this.statusFilter = next;
    this.applyFilter(true);
  }

  clearFilter(): void {
    this.searchQuery = '';
    this.applyFilter(true);
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.limit = event.pageSize;
    this.emitQuery();
  }

  handleEdit(mall: MallDTO): void {
    this.editMall.emit(mall);
  }

  handleManageFloors(mall: MallDTO): void {
    this.manageFloors.emit(mall);
  }

  handleToggleArchive(mall: MallDTO): void {
    this.toggleArchive.emit(mall);
  }

  handleReopen(mall: MallDTO): void {
    this.reopenMall.emit(mall);
  }

  handlePublish(mall: MallDTO): void {
    this.pendingVerifyId = null;
    this.publishMall.emit(mall);
  }

  promptVerify(mall: MallDTO): void {
    this.pendingVerifyId = mall.id || mall._id || null;
    this.verifySource = mall.verification?.source || 'Field verification';
  }

  cancelVerify(): void {
    this.pendingVerifyId = null;
  }

  confirmVerify(mall: MallDTO): void {
    const source = this.verifySource.trim() || 'Field verification';
    this.pendingVerifyId = null;
    this.verifyMall.emit({ mall, source });
  }

  getImageUrl(path?: string): string {
    if (!path) return 'assets/images/m1.jpg';
    if (path.startsWith('http')) return path;
    if (path.startsWith('/uploads')) return `http://localhost:5000${path}`;
    return path;
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img) {
      img.src = 'assets/images/m1.jpg';
    }
  }
}
