import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DashboardSummaryDTO } from '@mallcity/shared';
import { API_BASEURL, APIS } from '../../constant/app.constant';

@Injectable({
  providedIn: 'root',
})
export class AdminOpsService {
  private dashboardUrl = `${API_BASEURL}${APIS.ADMIN_DASHBOARD}`;

  constructor(private http: HttpClient) {}

  getDashboardSummary(): Observable<DashboardSummaryDTO> {
    return this.http.get<DashboardSummaryDTO>(this.dashboardUrl);
  }
}
