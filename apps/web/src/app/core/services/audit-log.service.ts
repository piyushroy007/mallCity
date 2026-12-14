import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuditAction, AuditEntityType, AuditLogDTO } from '@mallcity/shared';
import { API_BASEURL, APIS } from '../../constant/app.constant';

export interface AuditLogFilter {
  entityType?: AuditEntityType | '';
  action?: AuditAction | '';
  q?: string;
  limit?: number;
}

export interface AuditLogListResponse {
  items: AuditLogDTO[];
  total: number;
}

@Injectable({
  providedIn: 'root',
})
export class AuditLogService {
  private baseUrl = `${API_BASEURL}${APIS.AUDIT_LOGS}`;

  constructor(private http: HttpClient) {}

  listAuditLogs(filters: AuditLogFilter = {}): Observable<AuditLogListResponse> {
    let params = new HttpParams();
    if (filters.entityType) params = params.set('entityType', filters.entityType);
    if (filters.action) params = params.set('action', filters.action);
    if (filters.q?.trim()) params = params.set('q', filters.q.trim());
    if (filters.limit) params = params.set('limit', String(filters.limit));
    return this.http.get<AuditLogListResponse>(this.baseUrl, { params });
  }
}
