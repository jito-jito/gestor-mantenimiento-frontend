import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page, Role } from '../../../shared/models/api';
import { CreatedUser, CreateUserRequest, PlatformUser, UpdateUserRequest } from '../models/user';

/** HTTP client for /v1/users (Maintenance Service). */
@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/users`;

  list(q?: string, role?: Role, includeInactive = false): Observable<Page<PlatformUser>> {
    let params = new HttpParams().set('limit', 100).set('offset', 0);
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
