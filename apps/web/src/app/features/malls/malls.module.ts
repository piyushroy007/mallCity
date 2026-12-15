import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { MallListComponent } from './mall-list.component';
import { MallOverviewComponent } from './mall-overview/mall-overview.component';

const routes: Routes = [
  { path: '', component: MallListComponent },
  { path: ':slugOrId', component: MallOverviewComponent },
];

@NgModule({
  declarations: [MallListComponent, MallOverviewComponent],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class MallsModule {}
