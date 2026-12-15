import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { BrandSearchComponent } from './brand-search/brand-search.component';

const routes: Routes = [
  { path: '', component: BrandSearchComponent },
  { path: ':brandSlug', component: BrandSearchComponent },
];

@NgModule({
  declarations: [BrandSearchComponent],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class BrandsModule {}
