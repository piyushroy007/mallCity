import { Injectable } from '@angular/core';
import { MallDTO } from '@mallcity/shared';

export interface RecentMallEntry {
  id: string;
  slug?: string;
  name: string;
  city: string;
  address: string;
  mallImg: string;
  noOffloor: number;
  viewedAt: string;
}

export interface RecentSearchEntry {
  term: string;
  city?: string;
  searchedAt: string;
}

const RECENT_MALLS_KEY = 'mallcity_recent_malls';
const RECENT_SEARCHES_KEY = 'mallcity_recent_searches';
const MAX_RECENT_ITEMS = 6;

@Injectable({
  providedIn: 'root',
})
export class RecentHistoryService {
  getRecentMalls(): RecentMallEntry[] {
    try {
      const raw = localStorage.getItem(RECENT_MALLS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as RecentMallEntry[]) : [];
    } catch {
      return [];
    }
  }

  getRecentSearches(): RecentSearchEntry[] {
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as RecentSearchEntry[]) : [];
    } catch {
      return [];
    }
  }

  recordMallView(mall: MallDTO): RecentMallEntry[] {
    const id = mall.id || mall._id || '';
    if (!id && !mall.name) return this.getRecentMalls();

    const entry: RecentMallEntry = {
      id,
      slug: mall.slug,
      name: mall.name,
      city: mall.city,
      address: mall.address || '',
      mallImg: mall.mallImg || 'assets/images/m1.jpg',
      noOffloor: mall.noOffloor || mall.floors?.length || 1,
      viewedAt: new Date().toISOString(),
    };

    const next = [
      entry,
      ...this.getRecentMalls().filter(
        (item) => (item.id && id ? item.id !== id : item.name.toLowerCase() !== mall.name.toLowerCase()),
      ),
    ].slice(0, MAX_RECENT_ITEMS);

    this.writeStorage(RECENT_MALLS_KEY, next);
    return next;
  }

  recordSearch(term: string, city?: string): RecentSearchEntry[] {
    const cleanTerm = term.trim();
    if (!cleanTerm) return this.getRecentSearches();

    const needle = cleanTerm.toLowerCase();
    const next = [
      { term: cleanTerm, city, searchedAt: new Date().toISOString() },
      ...this.getRecentSearches().filter(
        (item) =>
          !(
            item.term.toLowerCase() === needle &&
            (item.city || '').toLowerCase() === (city || '').toLowerCase()
          ),
      ),
    ].slice(0, MAX_RECENT_ITEMS);

    this.writeStorage(RECENT_SEARCHES_KEY, next);
    return next;
  }

  clearHistory(): void {
    try {
      localStorage.removeItem(RECENT_MALLS_KEY);
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      /* ignore storage errors in restricted modes */
    }
  }

  private writeStorage(key: string, value: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore storage quota errors */
    }
  }
}
