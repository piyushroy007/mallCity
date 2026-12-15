import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { ShopListComponent } from './shop-list.component';
import { ShopDetailComponent } from './shop-detail/shop-detail.component';

const routes: Routes = [
  { path: '', component: ShopListComponent },
  { path: ':slugOrId', component: ShopDetailComponent },
];

@NgModule({
  declarations: [ShopListComponent, ShopDetailComponent],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class ShopsModule {}
