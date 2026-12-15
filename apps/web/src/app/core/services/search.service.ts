import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ShoppingIntentSearchResponseDTO } from '@mallcity/shared';
import { API_BASEURL, APIS } from '../../constant/app.constant';

export interface IntentSearchFilters {
  q?: string;
  city?: string;
  cityId?: string;
  category?: string[];
  audience?: string[];
  brand?: string[];
  onlyMatches?: boolean;
  openNow?: boolean;
  at?: string;
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root',
})
export class SearchService {
  private baseUrl = `${API_BASEURL}${APIS.SEARCH}`;

  constructor(private http: HttpClient) {}

  searchIntent(filters: IntentSearchFilters = {}): Observable<ShoppingIntentSearchResponseDTO> {
    let params = new HttpParams();
    if (filters.q) params = params.set('q', filters.q);
    if (filters.city) params = params.set('city', filters.city);
    if (filters.cityId) params = params.set('cityId', filters.cityId);
    for (const c of filters.category ?? []) {
      params = params.append('category', c);
    }
    for (const a of filters.audience ?? []) {
      params = params.append('audience', a);
    }
    for (const b of filters.brand ?? []) {
      params = params.append('brand', b);
    }
    if (filters.onlyMatches) params = params.set('onlyMatches', 'true');
    if (filters.openNow) params = params.set('openNow', 'true');
    if (filters.at) params = params.set('at', filters.at);
    if (filters.page !== undefined) params = params.set('page', String(filters.page));
    if (filters.limit !== undefined) params = params.set('limit', String(filters.limit));
    return this.http.get<ShoppingIntentSearchResponseDTO>(this.baseUrl, { params });
  }
}
