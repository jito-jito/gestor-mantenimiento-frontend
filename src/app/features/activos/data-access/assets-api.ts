import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../shared/models/api';
import {
  Asset,
  AssetHistoryEntry,
  AssetStatus,
  CreateAssetRequest,
  UpdateAssetRequest,
} from '../models/asset';

export interface AssetQuery {
  q?: string;
  includeInactive?: boolean;
  status?: AssetStatus;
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
    if (query.status) {
      params = params.set('status', query.status);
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

  /**
   * Names of the people who appear in a history (Maintenance Service, ADMIN and AUDITOR).
   * The history keeps the identity id (Entra oid); this maps it to the display name.
   */
  actorNames(): Observable<Record<string, string>> {
    type UserPage = Page<{ entraOid: string | null; displayName: string }>;
    const page = (offset: number) =>
      this.http.get<UserPage>(`${environment.apiBaseUrl}/v1/users`, {
        params: new HttpParams()
          .set('limit', 100)
          .set('offset', offset)
          .set('includeInactive', 'true'),
      });
    // H09: every page, so a history never shows an id instead of a name past 100 users.
    return page(0).pipe(
      expand((p) => (p.offset + p.limit < p.total ? page(p.offset + p.limit) : EMPTY)),
      reduce((all, p) => [...all, ...p.items], [] as UserPage['items']),
      map((users) =>
        Object.fromEntries(
          users.filter((u) => u.entraOid).map((u) => [u.entraOid as string, u.displayName]),
        ),
      ),
    );
  }

  /** Logical deactivation ("Dar de baja"): the record and its history stay. */
  deactivate(id: string, reason: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`, { body: { reason } });
  }
}
