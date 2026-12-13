import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page, Role } from '../../../shared/models/api';
import { CreatedUser, CreateUserRequest, PlatformUser, UpdateUserRequest } from '../models/user';

/** HTTP client for /v1/users (Maintenance Service). */
/** Rows per page of the list (the API accepts 100 at most); the page shows a pager past that. */
export const PAGE_SIZE = 100;

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/users`;

  list(
    q?: string,
    role?: Role,
    includeInactive = false,
    offset = 0,
  ): Observable<Page<PlatformUser>> {
    let params = new HttpParams().set('limit', PAGE_SIZE).set('offset', offset);
    if (q) params = params.set('q', q);
    if (role) params = params.set('role', role);
    if (includeInactive) params = params.set('includeInactive', 'true');
    return this.http.get<Page<PlatformUser>>(this.baseUrl, { params });
  }

  create(body: CreateUserRequest): Observable<CreatedUser> {
    return this.http.post<CreatedUser>(this.baseUrl, body, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  }

  update(id: string, body: UpdateUserRequest): Observable<PlatformUser> {
    return this.http.put<PlatformUser>(`${this.baseUrl}/${id}`, body);
  }

  deactivate(id: string, reason: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`, { body: { reason } });
  }
}
