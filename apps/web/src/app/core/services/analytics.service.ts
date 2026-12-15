import { HttpBackend, HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { AnalyticsEventInputDTO, normalizeSlug } from '@mallcity/shared';
import { API_BASEURL, APIS } from '../../constant/app.constant';

@Injectable({
  providedIn: 'root',
})
export class AnalyticsService {
  private endpoint = `${API_BASEURL}${APIS.LOGS}/events`;
  private http: HttpClient;

  constructor(handler: HttpBackend) {
    this.http = new HttpClient(handler);
  }

  trackEvent(input: AnalyticsEventInputDTO): void {
    const payload: AnalyticsEventInputDTO = {
      eventType: input.eventType,
      ...(input.citySlug ? { citySlug: normalizeSlug(input.citySlug) } : {}),
      ...(input.entityType ? { entityType: input.entityType } : {}),
      ...(input.entityId ? { entityId: input.entityId } : {}),
    };

    this.http.post(this.endpoint, payload).subscribe({
      next: () => {},
      error: () => {},
    });
  }
}
