import { Component, EventEmitter, Input, Output } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { formatCuisineLabel, PaginationMetaDTO, ShopDTO } from '@mallcity/shared';

export type AdminStoreStatusFilter = 'ALL' | 'ACTIVE' | 'DRAFT' | 'TEMPORARILY_CLOSED' | 'ARCHIVED';

export interface AdminStorePageQuery {
  page: number;
  limit: number;
  status: AdminStoreStatusFilter;
  q: string;
}

@Component({
  selector: 'app-store-admin-list',
  templateUrl: './store-list.component.html',
  styleUrls: ['./store-list.component.scss'],
})
export class StoreAdminListComponent {
  displayedColumns: string[] = [
    'image',
    'name',
    'mallName',
    'floorNo',
    'offerings',
    'status',
    'actions',
  ];
  dataSource = new MatTableDataSource<ShopDTO>([]);
  searchQuery = '';
  statusFilter: AdminStoreStatusFilter = 'ALL';
  page = 1;
  limit = 10;

  @Input() set storeListInput(value: ShopDTO[]) {
    this.dataSource.data = value || [];
  }
  get storeListInput(): ShopDTO[] {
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
    status: AdminStoreStatusFilter;
    nonce: number;
  } | null) {
    if (value && value.nonce !== this._presetCounter) {
      this._presetCounter = value.nonce;
      this.statusFilter = value.status;
      this.page = 1;
      this.emitQuery();
    }
  }

  @Output() queryChange = new EventEmitter<AdminStorePageQuery>();
  @Output() editShop = new EventEmitter<ShopDTO>();
  @Output() archiveShop = new EventEmitter<ShopDTO>();
  @Output() restoreShop = new EventEmitter<ShopDTO>();
  @Output() reopenShop = new EventEmitter<ShopDTO>();
  @Output() publishShop = new EventEmitter<ShopDTO>();
  @Output() verifyShop = new EventEmitter<{ shop: ShopDTO; source: string }>();

  pendingArchiveId: string | null = null;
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

  setStatusFilter(next: AdminStoreStatusFilter): void {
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

  entityId(shop: ShopDTO): string {
    return shop.id || shop._id || '';
  }

  handleEdit(shop: ShopDTO): void {
    this.pendingArchiveId = null;
    this.editShop.emit(shop);
  }

  promptArchive(shop: ShopDTO): void {
    this.pendingArchiveId = this.entityId(shop) || null;
  }

  cancelArchive(): void {
    this.pendingArchiveId = null;
  }

  confirmArchive(shop: ShopDTO): void {
    this.pendingArchiveId = null;
    this.archiveShop.emit(shop);
  }

  handleRestore(shop: ShopDTO): void {
    this.pendingArchiveId = null;
    this.restoreShop.emit(shop);
  }

  handleReopen(shop: ShopDTO): void {
    this.pendingArchiveId = null;
    this.reopenShop.emit(shop);
  }

  handlePublish(shop: ShopDTO): void {
    this.pendingArchiveId = null;
    this.pendingVerifyId = null;
    this.publishShop.emit(shop);
  }

  promptVerify(shop: ShopDTO): void {
    this.pendingArchiveId = null;
    this.pendingVerifyId = this.entityId(shop) || null;
    this.verifySource = shop.verification?.source || 'Field verification';
  }

  cancelVerify(): void {
    this.pendingVerifyId = null;
  }

  confirmVerify(shop: ShopDTO): void {
    const source = this.verifySource.trim() || 'Field verification';
    this.pendingVerifyId = null;
    this.verifyShop.emit({ shop, source });
  }

  floorsLabel(shop: ShopDTO): string {
    if (Array.isArray(shop.floorCodes) && shop.floorCodes.length > 0) {
      return shop.floorCodes.join(', ');
    }
    return shop.floorNo || '—';
  }

  offeringSummary(shop: ShopDTO): string[] {
    if (Array.isArray(shop.offerings) && shop.offerings.length > 0) {
      return shop.offerings.map((o) => {
        const label = o.categoryName || o.categorySlug || o.categoryId;
        const aud = o.audiences?.length ? ` (${o.audiences.join(', ')})` : '';
        return `${label}${aud}`;
      });
    }
    return shop.shopType ? [shop.shopType] : [];
  }

  cuisineLabel(slug: string): string {
    return formatCuisineLabel(slug);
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
