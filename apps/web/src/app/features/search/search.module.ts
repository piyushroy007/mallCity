import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { IntentSearchComponent } from './intent-search/intent-search.component';

const routes: Routes = [{ path: '', component: IntentSearchComponent }];

@NgModule({
  declarations: [IntentSearchComponent],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class SearchModule {}
