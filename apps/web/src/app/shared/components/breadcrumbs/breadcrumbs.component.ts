import { Component, Input } from '@angular/core';
import { BreadcrumbItemDTO } from '@mallcity/shared';

@Component({
  selector: 'app-breadcrumbs',
  templateUrl: './breadcrumbs.component.html',
  styleUrls: ['./breadcrumbs.component.scss'],
})
export class BreadcrumbsComponent {
  @Input() items: ReadonlyArray<BreadcrumbItemDTO> = [];
}
