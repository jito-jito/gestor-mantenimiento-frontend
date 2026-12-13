import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../shared/models/api';
import {
  CreateTicketRequest,
  Option,
  Ticket,
  TicketApproval,
  TicketHistoryEntry,
  TicketQuery,
} from '../models/ticket';

/** HTTP client for /v1/tickets (Maintenance Service) and the pickers the screens need. */
@Injectable({ providedIn: 'root' })
export class TicketsApi {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiBaseUrl}/v1`;
  private readonly baseUrl = `${this.api}/tickets`;

  list(query: TicketQuery = {}): Observable<Page<Ticket>> {
    let params = new HttpParams().set('limit', query.limit ?? 50).set('offset', query.offset ?? 0);
    for (const key of ['q', 'status', 'priority'] as const) {
      const value = query[key];
      if (value) params = params.set(key, value);
    }
    if (query.mine) params = params.set('mine', 'true');
    if (query.includeInactive) params = params.set('includeInactive', 'true');
    return this.http.get<Page<Ticket>>(this.baseUrl, { params });
  }

  get(id: string): Observable<Ticket> {
    return this.http.get<Ticket>(`${this.baseUrl}/${id}`);
  }

  history(id: string): Observable<{ history: TicketHistoryEntry[]; approvals: TicketApproval[] }> {
    return this.http.get<{ history: TicketHistoryEntry[]; approvals: TicketApproval[] }>(
      `${this.baseUrl}/${id}/history`,
    );
  }

  create(body: CreateTicketRequest): Observable<Ticket> {
    return this.http.post<Ticket>(this.baseUrl, body, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  }

  /** H07: edit title, description and priority of an active incident (ADMIN). */
  update(
    t: Ticket,
    body: { title: string; description: string; priority: Ticket['priority'] },
  ): Observable<Ticket> {
    return this.http.put<Ticket>(`${this.baseUrl}/${t.id}`, { ...body, version: t.version });
  }

  assign(t: Ticket, technicianId: string): Observable<Ticket> {
    return this.http.post<Ticket>(`${this.baseUrl}/${t.id}/assign`, {
      technicianId,
      version: t.version,
    });
  }

  start(t: Ticket): Observable<Ticket> {
    return this.http.post<Ticket>(`${this.baseUrl}/${t.id}/start`, { version: t.version });
  }

  submit(t: Ticket, note?: string): Observable<Ticket> {
    return this.http.post<Ticket>(`${this.baseUrl}/${t.id}/submit`, {
      version: t.version,
      note: note || undefined,
    });
  }

  decide(t: Ticket, decision: 'APPROVE' | 'REJECT', reason?: string): Observable<Ticket> {
    return this.http.post<Ticket>(`${this.baseUrl}/${t.id}/approve`, {
      decision,
      reason: reason || undefined,
      version: t.version,
    });
  }

  cancel(t: Ticket, reason: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${t.id}`, { body: { reason } });
  }

  resendNotices(t: Ticket): Observable<{ requeued: number }> {
    return this.http.post<{ requeued: number }>(`${this.baseUrl}/${t.id}/notifications/resend`, {});
  }

  /** The caller as a domain user (to know whether a ticket is assigned to them). */
  me(): Observable<{ id: string }> {
    return this.http.get<{ id: string }>(`${this.api}/users/me`);
  }

  /** Active assets for the "new incident" form (Asset Service). */
  /** Active assets for a picker; `q` searches by code or name (the API returns 100 at most). */
  assetOptions(q?: string): Observable<Option[]> {
    let params = new HttpParams().set('limit', 100).set('offset', 0);
    if (q) params = params.set('q', q);
    return this.http
      .get<Page<{ id: string; assetCode: string; name: string }>>(`${this.api}/assets`, { params })
      .pipe(map((p) => p.items.map((a) => ({ id: a.id, label: `${a.assetCode} · ${a.name}` }))));
  }

  /** Active technicians for assignment (ADMIN); `q` searches by name or e-mail (100 at most). */
  technicianOptions(q?: string): Observable<Option[]> {
    let params = new HttpParams().set('role', 'TECHNICIAN').set('limit', 100).set('offset', 0);
    if (q) params = params.set('q', q);
    return this.http
      .get<Page<{ id: string; displayName: string; email: string }>>(`${this.api}/users`, {
        params,
      })
      .pipe(map((p) => p.items.map((u) => ({ id: u.id, label: `${u.displayName} (${u.email})` }))));
  }
}
