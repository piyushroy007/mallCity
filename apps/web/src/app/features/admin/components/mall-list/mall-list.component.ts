import { AfterViewInit, Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { CATALOG_STATUSES, MallDTO } from '@mallcity/shared';

@Component({
  selector: 'app-mall-admin-list',
  templateUrl: './mall-list.component.html',
  styleUrls: ['./mall-list.component.scss'],
})
export class MallAdminListComponent implements AfterViewInit {
  displayedColumns: string[] = ['image', 'name', 'city', 'noOffloor', 'status', 'actions'];
  dataSource = new MatTableDataSource<MallDTO>([]);
  searchQuery = '';
  statusFilter: 'ALL' | 'ACTIVE' | 'TEMPORARILY_CLOSED' | 'DRAFT' | 'ARCHIVED' = 'ALL';

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  private _mallList: MallDTO[] = [];
  @Input() set mallListInput(value: MallDTO[]) {
    this._mallList = value || [];
    this.applyFilter(false);
  }
  get mallListInput(): MallDTO[] {
    return this._mallList;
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

  @Output() editMall = new EventEmitter<MallDTO>();
  @Output() manageFloors = new EventEmitter<MallDTO>();
  @Output() toggleArchive = new EventEmitter<MallDTO>();
  @Output() reopenMall = new EventEmitter<MallDTO>();
  @Output() publishMall = new EventEmitter<MallDTO>();

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  applyFilter(resetPage = true): void {
    const term = this.searchQuery.trim().toLowerCase();
    const filtered = this._mallList.filter((m) => {
      const status = m.status || CATALOG_STATUSES.ACTIVE;
      if (this.statusFilter !== 'ALL' && status !== this.statusFilter) {
        return false;
      }
      if (!term) return true;
      return (
        m.name.toLowerCase().includes(term) ||
        m.city.toLowerCase().includes(term) ||
        (m.address || '').toLowerCase().includes(term)
      );
    });
    this.dataSource.data = filtered;
    if (resetPage && this.paginator) {
      this.paginator.firstPage();
    }
  }

  setStatusFilter(next: 'ALL' | 'ACTIVE' | 'TEMPORARILY_CLOSED' | 'DRAFT' | 'ARCHIVED'): void {
    this.statusFilter = next;
    this.applyFilter(true);
  }

  clearFilter(): void {
    this.searchQuery = '';
    this.applyFilter(true);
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
    this.publishMall.emit(mall);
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
