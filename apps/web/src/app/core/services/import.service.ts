import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ImportCommitResponseDTO, ImportPreviewResponseDTO } from '@mallcity/shared';
import { API_BASEURL, APIS } from '../../constant/app.constant';

@Injectable({
  providedIn: 'root',
})
export class ImportService {
  private baseUrl = `${API_BASEURL}${APIS.IMPORTS}`;

  constructor(private http: HttpClient) {}

  downloadTemplate(mallId: string, format: 'csv' | 'xlsx'): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/malls/${mallId}/template`, {
      params: { format },
      responseType: 'blob',
    });
  }

  previewImport(mallId: string, file: File): Observable<ImportPreviewResponseDTO> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ImportPreviewResponseDTO>(`${this.baseUrl}/malls/${mallId}/preview`, formData);
  }

  commitImport(mallId: string, file: File): Observable<ImportCommitResponseDTO> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ImportCommitResponseDTO>(`${this.baseUrl}/malls/${mallId}/commit`, formData);
  }
}
