import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MaterialModule } from '../Material.Module';
import { CardComponent } from './components/card/card.component';
import { HighlightsColorDirective } from './directives/highlights-color.directive';
import { RepeatitemsDirective } from './directives/repeatitems.directive';

@NgModule({
  declarations: [CardComponent, HighlightsColorDirective, RepeatitemsDirective],
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, MaterialModule],
  exports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    MaterialModule,
    CardComponent,
    HighlightsColorDirective,
    RepeatitemsDirective,
  ],
})
export class SharedModule {}
