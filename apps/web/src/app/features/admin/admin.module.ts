import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { AdminHomeComponent } from './components/admin-home/admin-home.component';
import { AddCityComponent } from './components/add-city/add-city.component';
import { CityListComponent } from './components/city-list/city-list.component';
import { MallsComponent } from './components/malls/malls.component';
import { MallAdminListComponent } from './components/mall-list/mall-list.component';
import { FloorsComponent } from './components/floors/floors.component';
import { CategoriesComponent } from './components/categories/categories.component';
import { BrandsComponent } from './components/brands/brands.component';
import { ActivityComponent } from './components/activity/activity.component';
import { ImportComponent } from './components/import/import.component';
import { HoursEditorComponent } from './components/hours-editor/hours-editor.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { StoresComponent } from './components/stores/stores.component';
import { StoreAdminListComponent } from './components/store-list/store-list.component';

const routes: Routes = [{ path: '', component: AdminHomeComponent }];

@NgModule({
  declarations: [
    AdminHomeComponent,
    AddCityComponent,
    CityListComponent,
    MallsComponent,
    MallAdminListComponent,
    FloorsComponent,
    CategoriesComponent,
    BrandsComponent,
    ActivityComponent,
    ImportComponent,
    HoursEditorComponent,
    DashboardComponent,
    StoresComponent,
    StoreAdminListComponent,
  ],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class AdminModule {}
