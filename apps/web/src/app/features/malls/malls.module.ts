import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { MallListComponent } from './mall-list.component';

const routes: Routes = [{ path: '', component: MallListComponent }];

@NgModule({
  declarations: [MallListComponent],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class MallsModule {}
