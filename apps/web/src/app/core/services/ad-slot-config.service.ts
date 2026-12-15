import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type AdPlacementType =
  | 'top-banner'
  | 'left-sidebar'
  | 'right-sidebar'
  | 'in-feed'
  | 'sponsored-mall'
  | 'sponsored-shop';

export interface AdSlotState {
  placement: AdPlacementType;
  enabled: boolean;
  label: string;
}

const DEFAULT_SLOT_LABELS: Record<AdPlacementType, string> = {
  'top-banner': 'Top Banner Placement',
  'left-sidebar': 'Left Sidebar Placement',
  'right-sidebar': 'Right Sidebar Placement',
  'in-feed': 'In-Feed Directory Placement',
  'sponsored-mall': 'Sponsored Mall Card Placement',
  'sponsored-shop': 'Sponsored Store Card Placement',
};

const STORAGE_KEY = 'mallcity_ad_slots';

@Injectable({
  providedIn: 'root',
})
export class AdSlotConfigService {
  private readonly enabledPlacements$ = new BehaviorSubject<Set<AdPlacementType>>(
    this.readInitialPlacements(),
  );

  readonly placements$ = this.enabledPlacements$.asObservable();

  private readInitialPlacements(): Set<AdPlacementType> {
    try {
      const search = typeof window !== 'undefined' ? window.location.search : '';
      const params = new URLSearchParams(search);
      const fromUrl = params.get('adSlots');
      if (fromUrl) {
        return this.parsePlacementList(fromUrl);
      }
      const fromStorage = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (fromStorage) {
        return this.parsePlacementList(fromStorage);
      }
    } catch {
      /* Ignore storage/URL access errors; stay disabled by default. */
    }
    return new Set();
  }

  private parsePlacementList(raw: string): Set<AdPlacementType> {
    const clean = raw.trim().toLowerCase();
    if (!clean || clean === 'off' || clean === 'false' || clean === 'none') {
      return new Set();
    }
    const allKeys = Object.keys(DEFAULT_SLOT_LABELS) as AdPlacementType[];
    if (clean === 'preview' || clean === 'all' || clean === 'true') {
      return new Set(allKeys);
    }
    const chosen = new Set<AdPlacementType>();
    for (const part of clean.split(',').map((s) => s.trim())) {
      if ((allKeys as string[]).includes(part)) {
        chosen.add(part as AdPlacementType);
      }
    }
    return chosen;
  }

  syncFromUrlSearch(search: string): void {
    const params = new URLSearchParams(search);
    const paramVal = params.get('adSlots');
    if (paramVal !== null) {
      this.enabledPlacements$.next(this.parsePlacementList(paramVal));
    }
  }

  enablePreview(placements?: AdPlacementType[]): void {
    const next = placements
      ? new Set(placements)
      : new Set(Object.keys(DEFAULT_SLOT_LABELS) as AdPlacementType[]);
    this.enabledPlacements$.next(next);
  }

  disableAll(): void {
    this.enabledPlacements$.next(new Set());
  }

  isEnabled(placement: AdPlacementType): boolean {
    return this.enabledPlacements$.value.has(placement);
  }

  getSlotLabel(placement: AdPlacementType): string {
    return DEFAULT_SLOT_LABELS[placement];
  }
}
