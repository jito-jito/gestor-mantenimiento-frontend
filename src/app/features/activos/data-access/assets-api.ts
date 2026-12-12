import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../shared/models/api';
import { Asset, AssetHistoryEntry, CreateAssetRequest, UpdateAssetRequest } from '../models/asset';

export interface AssetQuery {
  q?: string;
  includeInactive?: boolean;
  limit?: number;
  offset?: number;
}

/** HTTP client for /v1/assets (Asset Service). */
@Injectable({ providedIn: 'root' })
export class AssetsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/assets`;

  list(query: AssetQuery = {}): Observable<Page<Asset>> {
    let params = new HttpParams().set('limit', query.limit ?? 50).set('offset', query.offset ?? 0);
    if (query.q) {
      params = params.set('q', query.q);
    }
    if (query.includeInactive) {
      params = params.set('includeInactive', 'true');
    }
    return this.http.get<Page<Asset>>(this.baseUrl, { params });
  }

  get(id: string): Observable<Asset> {
    return this.http.get<Asset>(`${this.baseUrl}/${id}`);
  }

  create(body: CreateAssetRequest): Observable<Asset> {
    return this.http.post<Asset>(this.baseUrl, body, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  }

  update(id: string, body: UpdateAssetRequest): Observable<Asset> {
    return this.http.put<Asset>(`${this.baseUrl}/${id}`, body);
  }

  history(id: string): Observable<AssetHistoryEntry[]> {
    return this.http.get<AssetHistoryEntry[]>(`${this.baseUrl}/${id}/history`);
  }

  /** Logical deactivation ("Dar de baja"): the record and its history stay. */
  deactivate(id: string, reason: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`, { body: { reason } });
  }
}
