import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../shared/models/api';
import { Notification, NotificationStatus, NoticeRequest } from '../models/notice';

/** /v1/notifications (Notification Service) and /v1/notice-requests (Maintenance outbox). */
/** Rows per page of the list (the API accepts 100 at most); the page shows a pager past that. */
export const PAGE_SIZE = 100;

@Injectable({ providedIn: 'root' })
export class NoticesApi {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiBaseUrl}/v1`;

  list(q?: string, status?: NotificationStatus, offset = 0): Observable<Page<Notification>> {
    let params = new HttpParams().set('limit', PAGE_SIZE).set('offset', offset);
    if (q) params = params.set('q', q);
    if (status) params = params.set('status', status);
    return this.http.get<Page<Notification>>(`${this.api}/notifications`, { params });
  }

  get(id: string): Observable<Notification> {
    return this.http.get<Notification>(`${this.api}/notifications/${id}`);
  }

  create(body: {
    recipient: string;
    recipientName?: string;
    subject: string;
    body: string;
  }): Observable<Notification> {
    return this.http.post<Notification>(`${this.api}/notifications`, body, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  }

  update(n: Notification, body: { recipient: string; subject: string; body: string }) {
    return this.http.put<Notification>(`${this.api}/notifications/${n.id}`, {
      ...body,
      version: n.version,
    });
  }

  resend(id: string): Observable<Notification> {
    return this.http.post<Notification>(`${this.api}/notifications/${id}/resend`, {});
  }

  annul(id: string, reason: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/notifications/${id}`, { body: { reason } });
  }

  requests(status?: NoticeRequest['status']): Observable<Page<NoticeRequest>> {
    let params = new HttpParams().set('limit', 100).set('offset', 0);
    if (status) params = params.set('status', status);
    return this.http.get<Page<NoticeRequest>>(`${this.api}/notice-requests`, { params });
  }

  retryRequest(id: string): Observable<unknown> {
    return this.http.post(`${this.api}/notice-requests/${id}/retry`, {});
  }
}
