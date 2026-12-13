import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../shared/models/api';
import {
  ExecutionQuery,
  Option,
  PlanRequest,
  PreventiveExecution,
  PreventivePlan,
} from '../models/preventive';

/** HTTP client for /v1/preventive-plans and /v1/preventive-executions (Maintenance Service). */
/** Rows per page of the list (the API accepts 100 at most); the page shows a pager past that. */
export const PAGE_SIZE = 100;

@Injectable({ providedIn: 'root' })
export class PreventiveApi {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiBaseUrl}/v1`;

  plans(q?: string, offset = 0): Observable<Page<PreventivePlan>> {
    let params = new HttpParams().set('limit', PAGE_SIZE).set('offset', offset);
    if (q) params = params.set('q', q);
    return this.http.get<Page<PreventivePlan>>(`${this.api}/preventive-plans`, { params });
  }

  createPlan(body: PlanRequest): Observable<PreventivePlan> {
    return this.http.post<PreventivePlan>(`${this.api}/preventive-plans`, body, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  }

  updatePlan(id: string, body: PlanRequest): Observable<PreventivePlan> {
    return this.http.put<PreventivePlan>(`${this.api}/preventive-plans/${id}`, body);
  }

  cancelPlan(id: string, reason: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/preventive-plans/${id}`, { body: { reason } });
  }

  executions(query: ExecutionQuery = {}): Observable<PreventiveExecution[]> {
    let params = new HttpParams();
    if (query.from) params = params.set('from', query.from);
    if (query.to) params = params.set('to', query.to);
    if (query.status) params = params.set('status', query.status);
    if (query.mine) params = params.set('mine', 'true');
    return this.http.get<PreventiveExecution[]>(`${this.api}/preventive-executions`, { params });
  }

  execution(id: string): Observable<PreventiveExecution> {
    return this.http.get<PreventiveExecution>(`${this.api}/preventive-executions/${id}`);
  }

  updateExecution(
    e: PreventiveExecution,
    status: 'IN_PROGRESS' | 'DONE' | 'CANCELLED',
    notes?: string,
  ): Observable<PreventiveExecution> {
    return this.http.put<PreventiveExecution>(`${this.api}/preventive-executions/${e.id}`, {
      status,
      notes: notes || undefined,
      version: e.version,
    });
  }

  me(): Observable<{ id: string }> {
    return this.http.get<{ id: string }>(`${this.api}/users/me`);
  }

  /** Active assets for a picker; `q` searches by code or name (the API returns 100 at most). */
  assetOptions(q?: string): Observable<Option[]> {
    let params = new HttpParams().set('limit', 100).set('offset', 0);
    if (q) params = params.set('q', q);
    return this.http
      .get<Page<{ id: string; assetCode: string; name: string }>>(`${this.api}/assets`, { params })
      .pipe(map((p) => p.items.map((a) => ({ id: a.id, label: `${a.assetCode} · ${a.name}` }))));
  }

  technicianOptions(q?: string): Observable<Option[]> {
    let params = new HttpParams().set('role', 'TECHNICIAN').set('limit', 100).set('offset', 0);
    if (q) params = params.set('q', q);
    return this.http
      .get<Page<{ id: string; displayName: string }>>(`${this.api}/users`, { params })
      .pipe(map((p) => p.items.map((u) => ({ id: u.id, label: u.displayName }))));
  }
}
