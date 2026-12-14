import { Component, ViewChild } from '@angular/core';
import { MatTabChangeEvent } from '@angular/material/tabs';
import { MallDTO } from '@mallcity/shared';
import { ActivityComponent } from '../activity/activity.component';

@Component({
  selector: 'app-admin-home',
  templateUrl: './admin-home.component.html',
  styleUrls: ['./admin-home.component.scss'],
})
export class AdminHomeComponent {
  selectedTabIndex = 0;
  selectedMallIdForFloors: string | null = null;

  @ViewChild(ActivityComponent) activityComponent?: ActivityComponent;

  openFloorsForMall(mall: MallDTO): void {
    this.selectedMallIdForFloors = mall.id || mall._id || null;
    this.selectedTabIndex = 2;
  }

  onTabChanged(event: MatTabChangeEvent): void {
    if (event.tab.textLabel === 'Activity' || this.selectedTabIndex === 7) {
      this.activityComponent?.loadLogs();
    }
  }
}
