import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../shared/models/api';
import { CreateSiteRequest, Site, SiteAsset, UpdateSiteRequest } from '../models/site';

/** HTTP client for /v1/sites (Asset Service). */
@Injectable({ providedIn: 'root' })
export class SitesApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/sites`;

  list(q?: string, includeInactive = false): Observable<Page<Site>> {
    let params = new HttpParams().set('limit', 100).set('offset', 0);
    if (q) params = params.set('q', q);
    if (includeInactive) params = params.set('includeInactive', 'true');
    return this.http.get<Page<Site>>(this.baseUrl, { params });
  }

  create(body: CreateSiteRequest): Observable<Site> {
    return this.http.post<Site>(this.baseUrl, body, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  }

  update(id: string, body: UpdateSiteRequest): Observable<Site> {
    return this.http.put<Site>(`${this.baseUrl}/${id}`, body);
  }

  assets(id: string): Observable<SiteAsset[]> {
    return this.http.get<SiteAsset[]>(`${this.baseUrl}/${id}/assets`);
  }

  deactivate(id: string, reason: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`, { body: { reason } });
  }
}
