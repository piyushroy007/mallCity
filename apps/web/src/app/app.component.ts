import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AdSlotConfigService } from './core/services/ad-slot-config.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private adConfig = inject(AdSlotConfigService);
  private sub?: Subscription;

  title = 'MallCity';

  ngOnInit(): void {
    this.sub = this.router.events
      .pipe(filter((ev): ev is NavigationEnd => ev instanceof NavigationEnd))
      .subscribe(() => {
        this.adConfig.syncFromUrlSearch(window.location.search);
      });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
