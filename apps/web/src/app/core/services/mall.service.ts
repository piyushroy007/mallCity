import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASEURL, APIS } from '../../constant/app.constant';
import {
  MallDTO,
  MutationResponseDTO,
  PagedResponseDTO,
  UpdateMallDTO,
} from '@mallcity/shared';

export interface MallQueryFilters {
  cityName?: string;
  city?: string;
  cityId?: string;
  q?: string;
  status?: string;
  sort?: 'name' | 'stores';
  openNow?: boolean;
  at?: string;
  includeUnpublished?: boolean;
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root',
})
export class MallService {
  private baseUrl = `${API_BASEURL}${APIS.MALL}`;

  constructor(private http: HttpClient) {}

  private buildMallParams(filters: MallQueryFilters = {}): HttpParams {
    let params = new HttpParams();
    const cityTerm = filters.city || filters.cityName;
    if (cityTerm) params = params.set('city', cityTerm);
    if (filters.cityId) params = params.set('cityId', filters.cityId);
    if (filters.q && filters.q.trim()) params = params.set('q', filters.q.trim());
    if (filters.status && filters.status !== 'ALL') params = params.set('status', filters.status);
    if (filters.sort) params = params.set('sort', filters.sort);
    if (filters.openNow) params = params.set('openNow', 'true');
    if (filters.at) params = params.set('at', filters.at);
    if (filters.includeUnpublished) params = params.set('includeUnpublished', 'true');
    if (filters.page !== undefined) params = params.set('page', String(filters.page));
    if (filters.limit !== undefined) params = params.set('limit', String(filters.limit));
    return params;
  }

  getAllMalls(
    cityName?: string,
    includeUnpublished = false,
    cityId?: string,
  ): Observable<MallDTO[]> {
    const params = this.buildMallParams({ cityName, cityId, includeUnpublished });
    return this.http.get<MallDTO[]>(this.baseUrl, { params });
  }

  getMallsPaged(filters: MallQueryFilters = {}): Observable<PagedResponseDTO<MallDTO>> {
    const params = this.buildMallParams({
      ...filters,
      page: filters.page ?? 1,
      limit: filters.limit ?? 20,
    });
    return this.http.get<PagedResponseDTO<MallDTO>>(this.baseUrl, { params });
  }

  getMallOverview(
    mallId: string,
    options: { includeUnpublished?: boolean; city?: string; at?: string } = {},
  ): Observable<MallDTO> {
    let params = new HttpParams();
    if (options.includeUnpublished) {
      params = params.set('includeUnpublished', 'true');
    }
    if (options.city) {
      params = params.set('city', options.city);
    }
    if (options.at) {
      params = params.set('at', options.at);
    }
    return this.http.get<MallDTO>(`${this.baseUrl}/${mallId}`, { params });
  }

  createMall(formData: FormData): Observable<MutationResponseDTO<MallDTO>> {
    return this.http.post<MutationResponseDTO<MallDTO>>(this.baseUrl, formData);
  }

  updateMall(
    mallId: string,
    payload: FormData | UpdateMallDTO,
  ): Observable<MutationResponseDTO<MallDTO>> {
    return this.http.put<MutationResponseDTO<MallDTO>>(`${this.baseUrl}/${mallId}`, payload);
  }

  archiveMall(mallId: string): Observable<MutationResponseDTO<MallDTO>> {
    return this.http.post<MutationResponseDTO<MallDTO>>(`${this.baseUrl}/${mallId}/archive`, {});
  }

  restoreMall(mallId: string): Observable<MutationResponseDTO<MallDTO>> {
    return this.http.post<MutationResponseDTO<MallDTO>>(`${this.baseUrl}/${mallId}/restore`, {});
  }
}
