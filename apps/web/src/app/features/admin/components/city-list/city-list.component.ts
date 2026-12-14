import { AfterViewInit, Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { CityDTO } from '@mallcity/shared';

@Component({
  selector: 'app-city-list',
  templateUrl: './city-list.component.html',
  styleUrls: ['./city-list.component.scss'],
})
export class CityListComponent implements AfterViewInit {
  displayedColumns: string[] = ['name', 'state', 'cityCode', 'status', 'edit'];
  dataSource = new MatTableDataSource<CityDTO>([]);

  searchQuery = '';
  statusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' = 'ALL';

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  private _cityList: CityDTO[] = [];
  @Input() set cityListInput(value: CityDTO[]) {
    this._cityList = value || [];
    this.applyFilter(false);
  }
  get cityListInput(): CityDTO[] {
    return this._cityList;
  }

  @Output() editCity = new EventEmitter<CityDTO>();
  @Output() toggleActive = new EventEmitter<CityDTO>();

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  applyFilter(resetPage = true): void {
    const q = this.searchQuery.trim().toLowerCase();
    const filtered = this._cityList.filter((city) => {
      const isCityActive = city.isActive !== false;
      if (this.statusFilter === 'ACTIVE' && !isCityActive) return false;
      if (this.statusFilter === 'INACTIVE' && isCityActive) return false;
      if (!q) return true;

      return (
        city.name.toLowerCase().includes(q) ||
        (city.displayName || '').toLowerCase().includes(q) ||
        city.state.toLowerCase().includes(q) ||
        String(city.cityCode).includes(q) ||
        (city.aliases || []).some((a) => a.toLowerCase().includes(q))
      );
    });

    this.dataSource.data = filtered;
    if (resetPage && this.paginator) {
      this.paginator.firstPage();
    }
  }

  setStatusFilter(next: 'ALL' | 'ACTIVE' | 'INACTIVE'): void {
    this.statusFilter = next;
    this.applyFilter(true);
  }

  handleEditCity(city: CityDTO): void {
    this.editCity.emit(city);
  }

  handleToggleActive(city: CityDTO): void {
    this.toggleActive.emit(city);
  }
}
