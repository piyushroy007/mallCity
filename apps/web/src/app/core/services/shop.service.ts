import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  MutationResponseDTO,
  PagedResponseDTO,
  ShopDetailResponseDTO,
  ShopDTO,
  UpdateShopDTO,
} from '@mallcity/shared';
import { API_BASEURL, APIS } from '../../constant/app.constant';

export interface ShopQueryFilters {
  city?: string;
  cityId?: string;
  mallId?: string;
  mallName?: string;
  brandId?: string;
  floor?: string | string[];
  floorNo?: string | string[];
  category?: string | string[];
  shopType?: string | string[];
  audience?: string | string[];
  cuisine?: string | string[];
  status?: string;
  q?: string;
  openNow?: boolean;
  at?: string;
  includeUnpublished?: boolean;
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root',
})
export class ShopService {
  private baseUrl = `${API_BASEURL}${APIS.SHOP}`;

  constructor(private http: HttpClient) {}

  private appendMultiParam(
    params: HttpParams,
    key: string,
    value?: string | string[],
  ): HttpParams {
    if (!value) return params;
    const values = (Array.isArray(value) ? value : [value])
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item.toUpperCase() !== 'ALL');
    let next = params;
    for (const item of values) {
      next = next.append(key, item);
    }
    return next;
  }

  private buildShopParams(filters: ShopQueryFilters = {}): HttpParams {
    let params = new HttpParams();
    if (filters.city) params = params.set('city', filters.city);
    if (filters.cityId) params = params.set('cityId', filters.cityId);
    if (filters.mallId) params = params.set('mallId', filters.mallId);
    if (filters.mallName) params = params.set('mallName', filters.mallName);
    if (filters.brandId) params = params.set('brandId', filters.brandId);
    params = this.appendMultiParam(params, 'floor', filters.floor);
    params = this.appendMultiParam(params, 'floorNo', filters.floorNo);
    params = this.appendMultiParam(params, 'category', filters.category);
    params = this.appendMultiParam(params, 'shopType', filters.shopType);
    params = this.appendMultiParam(params, 'audience', filters.audience);
    params = this.appendMultiParam(params, 'cuisine', filters.cuisine);
    if (filters.status && filters.status !== 'ALL') params = params.set('status', filters.status);
    if (filters.q && filters.q.trim()) params = params.set('q', filters.q.trim());
    if (filters.openNow) params = params.set('openNow', 'true');
    if (filters.at) params = params.set('at', filters.at);
    if (filters.includeUnpublished) params = params.set('includeUnpublished', 'true');
    if (filters.page !== undefined) params = params.set('page', String(filters.page));
    if (filters.limit !== undefined) params = params.set('limit', String(filters.limit));
    return params;
  }

  getShops(filters: ShopQueryFilters = {}): Observable<ShopDTO[]> {
    const params = this.buildShopParams(filters);
    return this.http.get<ShopDTO[]>(this.baseUrl, { params });
  }

  getShopsPaged(filters: ShopQueryFilters = {}): Observable<PagedResponseDTO<ShopDTO>> {
    const params = this.buildShopParams({
      ...filters,
      page: filters.page ?? 1,
      limit: filters.limit ?? 20,
    });
    return this.http.get<PagedResponseDTO<ShopDTO>>(this.baseUrl, { params });
  }

  getShopDetail(
    shopId: string,
    options: boolean | { mallId?: string; includeUnpublished?: boolean; at?: string } = false,
  ): Observable<ShopDetailResponseDTO> {
    const normalized =
      typeof options === 'boolean' ? { includeUnpublished: options } : options;
    let params = new HttpParams();
    if (normalized.mallId) {
      params = params.set('mallId', normalized.mallId);
    }
    if (normalized.includeUnpublished) {
      params = params.set('includeUnpublished', 'true');
    }
    if (normalized.at) {
      params = params.set('at', normalized.at);
    }
    return this.http.get<ShopDetailResponseDTO>(`${this.baseUrl}/${shopId}`, { params });
  }

  createShop(formData: FormData): Observable<MutationResponseDTO<ShopDTO>> {
    return this.http.post<MutationResponseDTO<ShopDTO>>(this.baseUrl, formData);
  }

  updateShop(
    shopId: string,
    payload: FormData | UpdateShopDTO,
  ): Observable<MutationResponseDTO<ShopDTO>> {
    return this.http.put<MutationResponseDTO<ShopDTO>>(`${this.baseUrl}/${shopId}`, payload);
  }

  archiveShop(shopId: string): Observable<MutationResponseDTO<ShopDTO>> {
    return this.http.post<MutationResponseDTO<ShopDTO>>(`${this.baseUrl}/${shopId}/archive`, {});
  }

  restoreShop(shopId: string): Observable<MutationResponseDTO<ShopDTO>> {
    return this.http.post<MutationResponseDTO<ShopDTO>>(`${this.baseUrl}/${shopId}/restore`, {});
  }
}
