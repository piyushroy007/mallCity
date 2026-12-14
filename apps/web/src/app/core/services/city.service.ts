import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASEURL, APIS } from '../../constant/app.constant';
import {
  CheckCityResponseDTO,
  CityDTO,
  CreateCityDTO,
  IndianCitiesPayloadDTO,
  MutationResponseDTO,
  UpdateCityDTO,
} from '@mallcity/shared';

@Injectable({
  providedIn: 'root',
})
export class CityService {
  private baseUrl = `${API_BASEURL}${APIS.CITY}`;

  constructor(private http: HttpClient) {}

  getAllCities(
    options: { q?: string; countryCode?: string; state?: string; includeInactive?: boolean } = {},
  ): Observable<CityDTO[]> {
    let params = new HttpParams();
    if (options.q) params = params.set('q', options.q);
    if (options.countryCode) params = params.set('countryCode', options.countryCode);
    if (options.state) params = params.set('state', options.state);
    if (options.includeInactive) params = params.set('includeInactive', 'true');
    return this.http.get<CityDTO[]>(this.baseUrl, { params });
  }

  checkCity(cityCodeOrId: number | string): Observable<CheckCityResponseDTO> {
    return this.http.get<CheckCityResponseDTO>(`${this.baseUrl}/${cityCodeOrId}`);
  }

  createCity(cityData: CreateCityDTO): Observable<MutationResponseDTO<CityDTO>> {
    return this.http.post<MutationResponseDTO<CityDTO>>(this.baseUrl, cityData);
  }

  updateCity(id: string, cityData: UpdateCityDTO): Observable<MutationResponseDTO<CityDTO>> {
    return this.http.put<MutationResponseDTO<CityDTO>>(`${this.baseUrl}/${id}`, cityData);
  }

  toggleCityActive(id: string, isActive: boolean): Observable<MutationResponseDTO<CityDTO>> {
    return this.http.patch<MutationResponseDTO<CityDTO>>(`${this.baseUrl}/${id}`, { isActive });
  }

  getIndianCities(): Observable<IndianCitiesPayloadDTO> {
    return this.http.get<IndianCitiesPayloadDTO>(`${this.baseUrl}/indianCities`);
  }
}
