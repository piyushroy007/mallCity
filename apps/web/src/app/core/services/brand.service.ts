import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  BrandDTO,
  CityBrandBranchesResponseDTO,
  CreateBrandDTO,
  MutationResponseDTO,
  UpdateBrandDTO,
} from '@mallcity/shared';
import { API_BASEURL, APIS } from '../../constant/app.constant';

@Injectable({
  providedIn: 'root',
})
export class BrandService {
  private baseUrl = `${API_BASEURL}${APIS.BRAND}`;
  private cityBaseUrl = `${API_BASEURL}${APIS.CITY}`;

  constructor(private http: HttpClient) {}

  listBrands(options: { q?: string; includeInactive?: boolean } = {}): Observable<BrandDTO[]> {
    let params = new HttpParams();
    if (options.q) params = params.set('q', options.q);
    if (options.includeInactive) params = params.set('includeInactive', 'true');
    return this.http.get<BrandDTO[]>(this.baseUrl, { params });
  }

  getCityBrandBranches(
    cityId: string,
    brandSlug: string,
  ): Observable<CityBrandBranchesResponseDTO> {
    return this.http.get<CityBrandBranchesResponseDTO>(
      `${this.cityBaseUrl}/${cityId}/brands/${brandSlug}/shops`,
    );
  }

  createBrand(input: CreateBrandDTO): Observable<MutationResponseDTO<BrandDTO>> {
    return this.http.post<MutationResponseDTO<BrandDTO>>(this.baseUrl, input);
  }

  updateBrand(
    brandId: string,
    input: UpdateBrandDTO,
  ): Observable<MutationResponseDTO<BrandDTO>> {
    return this.http.put<MutationResponseDTO<BrandDTO>>(`${this.baseUrl}/${brandId}`, input);
  }

  archiveBrand(brandId: string): Observable<MutationResponseDTO<BrandDTO>> {
    return this.http.post<MutationResponseDTO<BrandDTO>>(`${this.baseUrl}/${brandId}/archive`, {});
  }

  restoreBrand(brandId: string): Observable<MutationResponseDTO<BrandDTO>> {
    return this.http.post<MutationResponseDTO<BrandDTO>>(`${this.baseUrl}/${brandId}/restore`, {});
  }
}
