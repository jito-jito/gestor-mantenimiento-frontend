import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/** Metadata of a technical document (RF-09). The file itself lives in S3. */
export interface AssetDocument {
  id: string;
  assetId: string;
  title: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  isActive: boolean;
  version: number;
  uploadedBy: string;
  createdAt: string;
}

/** Same rule as the Asset Service: PDF, images, text and Office files up to 8 MB. */
export const DOCUMENT_ACCEPT = '.pdf,.png,.jpg,.jpeg,.txt,.docx,.xlsx';
export const DOCUMENT_MAX_BYTES = 8 * 1024 * 1024;

/** HTTP client for /v1/assets/{id}/documents (Asset Service). */
@Injectable({ providedIn: 'root' })
export class DocumentsApi {
  private readonly http = inject(HttpClient);
  private readonly url = (assetId: string) =>
    `${environment.apiBaseUrl}/v1/assets/${assetId}/documents`;

  list(assetId: string): Observable<AssetDocument[]> {
    return this.http.get<AssetDocument[]>(this.url(assetId));
  }

  upload(assetId: string, title: string, file: File): Observable<AssetDocument> {
    const body = new FormData();
    body.append('title', title);
    body.append('file', file, file.name);
    return this.http.post<AssetDocument>(this.url(assetId), body);
  }

  rename(assetId: string, doc: AssetDocument, title: string): Observable<AssetDocument> {
    return this.http.put<AssetDocument>(`${this.url(assetId)}/${doc.id}`, {
      title,
      version: doc.version,
    });
  }

  download(assetId: string, docId: string): Observable<Blob> {
    return this.http.get(`${this.url(assetId)}/${docId}/content`, { responseType: 'blob' });
  }

  deactivate(assetId: string, docId: string, reason: string): Observable<void> {
    return this.http.delete<void>(`${this.url(assetId)}/${docId}`, { body: { reason } });
  }
}
