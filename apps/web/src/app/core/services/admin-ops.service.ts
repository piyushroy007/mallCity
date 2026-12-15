import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, Subject, tap } from 'rxjs';
import { CatalogVerificationDTO, DashboardSummaryDTO, OperationalMetricsDTO } from '@mallcity/shared';
import { API_BASEURL, APIS } from '../../constant/app.constant';

export interface VerifyEntityResponse {
  msg: string;
  data: {
    entityType: 'Mall' | 'Shop';
    id: string;
    name: string;
    verification: CatalogVerificationDTO;
  };
}

@Injectable({
  providedIn: 'root',
})
export class AdminOpsService {
  private adminBase = `${API_BASEURL}${APIS.ADMIN_OPS}`;
  private dashboardUrl = `${API_BASEURL}${APIS.ADMIN_DASHBOARD}`;
  readonly summaryRefresh$ = new Subject<void>();

  constructor(private http: HttpClient) {}

  getDashboardSummary(): Observable<DashboardSummaryDTO> {
    return this.http.get<DashboardSummaryDTO>(this.dashboardUrl);
  }

  getOperationalMetrics(): Observable<OperationalMetricsDTO> {
    return this.http.get<OperationalMetricsDTO>(`${this.adminBase}/metrics`);
  }

  verifyEntity(
    entityType: 'Mall' | 'Shop',
    entityId: string,
    source: string,
  ): Observable<VerifyEntityResponse> {
    return this.http
      .post<VerifyEntityResponse>(`${this.adminBase}/verify/${entityType}/${entityId}`, { source })
      .pipe(tap(() => this.summaryRefresh$.next()));
  }

  getVerificationReport(city?: string): Observable<unknown> {
    let params = new HttpParams();
    if (city?.trim()) params = params.set('city', city.trim());
    return this.http.get(`${this.adminBase}/verification-report`, { params });
  }
}
