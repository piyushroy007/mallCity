import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { ShopListComponent } from './shop-list.component';

const routes: Routes = [{ path: '', component: ShopListComponent }];

@NgModule({
  declarations: [ShopListComponent],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class ShopsModule {}
