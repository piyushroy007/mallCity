import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MaterialModule } from '../Material.Module';
import { AdSlotComponent } from './components/ad-slot/ad-slot.component';
import { BreadcrumbsComponent } from './components/breadcrumbs/breadcrumbs.component';
import { CardComponent } from './components/card/card.component';
import { HighlightsColorDirective } from './directives/highlights-color.directive';
import { RepeatitemsDirective } from './directives/repeatitems.directive';

@NgModule({
  declarations: [
    AdSlotComponent,
    BreadcrumbsComponent,
    CardComponent,
    HighlightsColorDirective,
    RepeatitemsDirective,
  ],
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, MaterialModule],
  exports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    MaterialModule,
    AdSlotComponent,
    BreadcrumbsComponent,
    CardComponent,
    HighlightsColorDirective,
    RepeatitemsDirective,
  ],
})
export class SharedModule {}
