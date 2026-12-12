import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../shared/models/api';
import { CreateSparePartRequest, SparePart, UpdateSparePartRequest } from '../models/spare-part';

/** HTTP client for /v1/spare-parts (Asset Service). */
@Injectable({ providedIn: 'root' })
export class SparePartsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/spare-parts`;

  list(q?: string, belowMinimum = false): Observable<Page<SparePart>> {
    let params = new HttpParams().set('limit', 100).set('offset', 0);
    if (q) params = params.set('q', q);
    if (belowMinimum) params = params.set('belowMinimum', 'true');
    return this.http.get<Page<SparePart>>(this.baseUrl, { params });
  }

  create(body: CreateSparePartRequest): Observable<SparePart> {
    return this.http.post<SparePart>(this.baseUrl, body, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  }

  update(id: string, body: UpdateSparePartRequest): Observable<SparePart> {
    return this.http.put<SparePart>(`${this.baseUrl}/${id}`, body);
  }

  deactivate(id: string, reason: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`, { body: { reason } });
  }
}
