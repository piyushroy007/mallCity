import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASEURL, APIS } from '../../constant/app.constant';
import { MallDTO, MutationResponseDTO, UpdateMallDTO } from '@mallcity/shared';

@Injectable({
  providedIn: 'root',
})
export class MallService {
  private baseUrl = `${API_BASEURL}${APIS.MALL}`;

  constructor(private http: HttpClient) {}

  getAllMalls(cityName?: string, includeUnpublished = false): Observable<MallDTO[]> {
    let params = new HttpParams();
    if (cityName) {
      params = params.set('city', cityName);
    }
    if (includeUnpublished) {
      params = params.set('includeUnpublished', 'true');
    }
    return this.http.get<MallDTO[]>(this.baseUrl, { params });
  }

  getMallOverview(mallId: string, includeUnpublished = false): Observable<MallDTO> {
    let params = new HttpParams();
    if (includeUnpublished) {
      params = params.set('includeUnpublished', 'true');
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
