import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { MatTabChangeEvent } from '@angular/material/tabs';
import { MallDTO } from '@mallcity/shared';
import { SeoService } from '../../../../core/services/seo.service';
import { ActivityComponent } from '../activity/activity.component';
import {
  DashboardComponent,
  DashboardNavigationEvent,
  StatusPresetFilter,
} from '../dashboard/dashboard.component';

@Component({
  selector: 'app-admin-home',
  templateUrl: './admin-home.component.html',
  styleUrls: ['./admin-home.component.scss'],
})
export class AdminHomeComponent implements OnInit {
  private seo = inject(SeoService);
  selectedTabIndex = 0;

  ngOnInit(): void {
    this.seo.setNoIndex('Admin Portal | MallCity', '/admin');
  }
  selectedMallIdForFloors: string | null = null;
  mallStatusPreset: { status: StatusPresetFilter; nonce: number } | null = null;
  shopStatusPreset: { status: StatusPresetFilter; nonce: number } | null = null;
  private presetCounter = 0;

  @ViewChild(ActivityComponent) activityComponent?: ActivityComponent;
  @ViewChild(DashboardComponent) dashboardComponent?: DashboardComponent;

  openFloorsForMall(mall: MallDTO): void {
    this.selectedMallIdForFloors = mall.id || mall._id || null;
    this.selectedTabIndex = 2;
  }

  onDashboardNavigate(nav: DashboardNavigationEvent): void {
    this.presetCounter += 1;
    switch (nav.tab) {
      case 'cities':
        this.selectedTabIndex = 0;
        break;
      case 'malls':
        this.selectedTabIndex = 1;
        if (nav.statusFilter) {
          this.mallStatusPreset = { status: nav.statusFilter, nonce: this.presetCounter };
        }
        break;
      case 'categories':
        this.selectedTabIndex = 3;
        break;
      case 'brands':
        this.selectedTabIndex = 4;
        break;
      case 'stores':
        this.selectedTabIndex = 5;
        if (nav.statusFilter) {
          this.shopStatusPreset = { status: nav.statusFilter, nonce: this.presetCounter };
        }
        break;
    }
  }

  onTabChanged(event: MatTabChangeEvent): void {
    this.dashboardComponent?.loadSummary();
    if (event.tab.textLabel === 'Activity' || this.selectedTabIndex === 7) {
      this.activityComponent?.loadLogs();
    }
  }
}
