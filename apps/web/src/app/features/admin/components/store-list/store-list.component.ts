import { AfterViewInit, Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { CATALOG_STATUSES, formatCuisineLabel, ShopDTO } from '@mallcity/shared';

@Component({
  selector: 'app-store-admin-list',
  templateUrl: './store-list.component.html',
  styleUrls: ['./store-list.component.scss'],
})
export class StoreAdminListComponent implements AfterViewInit {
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
  statusFilter: 'ALL' | 'ACTIVE' | 'DRAFT' | 'TEMPORARILY_CLOSED' | 'ARCHIVED' = 'ALL';

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  private _storeList: ShopDTO[] = [];
  @Input() set storeListInput(value: ShopDTO[]) {
    this._storeList = value || [];
    this.applyFilter(false);
  }
  get storeListInput(): ShopDTO[] {
    return this._storeList;
  }

  private _presetCounter = 0;
  @Input() set presetStatusFilter(value: {
    status: 'ALL' | 'ACTIVE' | 'DRAFT' | 'TEMPORARILY_CLOSED' | 'ARCHIVED';
    nonce: number;
  } | null) {
    if (value && value.nonce !== this._presetCounter) {
      this._presetCounter = value.nonce;
      this.statusFilter = value.status;
      this.applyFilter(true);
    }
  }

  @Output() editShop = new EventEmitter<ShopDTO>();
  @Output() archiveShop = new EventEmitter<ShopDTO>();
  @Output() restoreShop = new EventEmitter<ShopDTO>();
  @Output() reopenShop = new EventEmitter<ShopDTO>();
  @Output() publishShop = new EventEmitter<ShopDTO>();
  @Output() verifyShop = new EventEmitter<{ shop: ShopDTO; source: string }>();

  pendingArchiveId: string | null = null;
  pendingVerifyId: string | null = null;
  verifySource = 'Field verification';

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  applyFilter(resetPage = true): void {
    const term = this.searchQuery.trim().toLowerCase();
    const filtered = this._storeList.filter((s) => {
      const status = s.status || CATALOG_STATUSES.ACTIVE;
      if (this.statusFilter !== 'ALL' && status !== this.statusFilter) return false;
      if (!term) return true;
      return (
        s.name.toLowerCase().includes(term) ||
        s.mallName.toLowerCase().includes(term) ||
        s.city.toLowerCase().includes(term) ||
        (s.shopNumber || '').toLowerCase().includes(term) ||
        (s.shopType || '').toLowerCase().includes(term) ||
        (s.floorCodes || []).some((f) => f.toLowerCase().includes(term))
      );
    });
    this.dataSource.data = filtered;
    if (resetPage && this.paginator) {
      this.paginator.firstPage();
    }
  }

  setStatusFilter(next: 'ALL' | 'ACTIVE' | 'DRAFT' | 'TEMPORARILY_CLOSED' | 'ARCHIVED'): void {
    this.statusFilter = next;
    this.applyFilter(true);
  }

  clearFilter(): void {
    this.searchQuery = '';
    this.applyFilter(true);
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
