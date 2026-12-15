import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { CanonicalPageComponent } from './canonical.component';

const routes: Routes = [
  {
    path: '',
    component: CanonicalPageComponent,
  },
];

@NgModule({
  declarations: [CanonicalPageComponent],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class CanonicalModule {}
