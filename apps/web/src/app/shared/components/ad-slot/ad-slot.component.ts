import { Component, HostBinding, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { AdPlacementType, AdSlotConfigService } from '../../../core/services/ad-slot-config.service';

@Component({
  selector: 'app-ad-slot',
  templateUrl: './ad-slot.component.html',
  styleUrls: ['./ad-slot.component.scss'],
})
export class AdSlotComponent implements OnInit, OnDestroy {
  private adConfig = inject(AdSlotConfigService);
  private sub?: Subscription;

  @Input({ required: true }) placement!: AdPlacementType;

  enabled = false;

  @HostBinding('class.is-hidden-slot')
  get isHiddenSlot(): boolean {
    return !this.enabled;
  }

  @HostBinding('class.is-sidebar-slot')
  get isSidebarSlot(): boolean {
    return this.placement === 'left-sidebar' || this.placement === 'right-sidebar';
  }

  ngOnInit(): void {
    this.sub = this.adConfig.placements$.subscribe((set) => {
      this.enabled = this.placement ? set.has(this.placement) : false;
    });
  }

  get slotLabel(): string {
    return this.placement ? this.adConfig.getSlotLabel(this.placement) : 'Ad Placement';
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
