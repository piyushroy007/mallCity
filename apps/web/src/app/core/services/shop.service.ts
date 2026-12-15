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
  floor?: string;
  floorNo?: string;
  category?: string;
  shopType?: string;
  audience?: string;
  cuisine?: string;
  status?: string;
  q?: string;
  openNow?: boolean;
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

  private buildShopParams(filters: ShopQueryFilters = {}): HttpParams {
    let params = new HttpParams();
    if (filters.city) params = params.set('city', filters.city);
    if (filters.cityId) params = params.set('cityId', filters.cityId);
    if (filters.mallId) params = params.set('mallId', filters.mallId);
    if (filters.mallName) params = params.set('mallName', filters.mallName);
    if (filters.brandId) params = params.set('brandId', filters.brandId);
    if (filters.floor && filters.floor !== 'ALL') params = params.set('floor', filters.floor);
    if (filters.floorNo && filters.floorNo !== 'ALL') params = params.set('floorNo', filters.floorNo);
    if (filters.category && filters.category !== 'ALL') params = params.set('category', filters.category);
    if (filters.shopType && filters.shopType !== 'ALL') params = params.set('shopType', filters.shopType);
    if (filters.audience && filters.audience !== 'ALL') params = params.set('audience', filters.audience);
    if (filters.cuisine && filters.cuisine !== 'ALL') params = params.set('cuisine', filters.cuisine);
    if (filters.status && filters.status !== 'ALL') params = params.set('status', filters.status);
    if (filters.q && filters.q.trim()) params = params.set('q', filters.q.trim());
    if (filters.openNow) params = params.set('openNow', 'true');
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

  getShopDetail(shopId: string, includeUnpublished = false): Observable<ShopDetailResponseDTO> {
    let params = new HttpParams();
    if (includeUnpublished) {
      params = params.set('includeUnpublished', 'true');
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
