import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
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

  getAllCities(): Observable<CityDTO[]> {
    return this.http.get<CityDTO[]>(this.baseUrl);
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

  getIndianCities(): Observable<IndianCitiesPayloadDTO> {
    return this.http.get<IndianCitiesPayloadDTO>(`${this.baseUrl}/indianCities`);
  }
}
