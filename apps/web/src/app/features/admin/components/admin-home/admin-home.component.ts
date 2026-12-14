import { Component } from '@angular/core';
import { MallDTO } from '@mallcity/shared';

@Component({
  selector: 'app-admin-home',
  templateUrl: './admin-home.component.html',
  styleUrls: ['./admin-home.component.scss'],
})
export class AdminHomeComponent {
  selectedTabIndex = 0;
  selectedMallIdForFloors: string | null = null;

  openFloorsForMall(mall: MallDTO): void {
    this.selectedMallIdForFloors = mall.id || mall._id || null;
    this.selectedTabIndex = 2;
  }
}
