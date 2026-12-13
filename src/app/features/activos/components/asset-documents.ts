import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { Problem } from '../../../shared/models/api';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { dateTimeCl } from '../../../shared/utils/format';
import {
  AssetDocument,
  DOCUMENT_ACCEPT,
  DOCUMENT_MAX_BYTES,
  DocumentsApi,
} from '../data-access/documents-api';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

/** RF-09: documents of an asset. Every role downloads; ADMIN uploads, renames and deactivates. */
@Component({
  selector: 'app-asset-documents',
  imports: [ResponsiveTable, ReactiveFormsModule, ProblemAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (canManage() && active()) {
      <form
        class="card form-grid"
        [formGroup]="form"
        (ngSubmit)="upload()"
        aria-label="Subir documento"
      >
        <label>Título <input formControlName="title" placeholder="Manual de operación" /></label>
        <label>
          Archivo (PDF, imagen, TXT, DOCX o XLSX, hasta 8 MB)
          <input type="file" [accept]="accept" (change)="pick($event)" />
        </label>
        <div class="actions">
          <button type="submit" class="primary" [disabled]="form.invalid || !file() || busy()">
            {{ busy() ? 'Subiendo…' : 'Subir documento' }}
          </button>
        </div>
      </form>
    }
    <app-problem-alert [problem]="error()" />
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Título</th>
            <th scope="col">Archivo</th>
            <th scope="col">Tamaño</th>
            <th scope="col">Subido</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          @for (d of docs(); track d.id) {
            <tr>
              <td>{{ d.title }}</td>
              <td class="mono">{{ d.fileName }}</td>
              <td>{{ size(d.sizeBytes) }}</td>
              <td class="nowrap">{{ fmt(d.createdAt) }}</td>
              <td>
                <button type="button" class="link" (click)="download(d)">Descargar</button>
                @if (canManage()) {
                  <button type="button" class="link" (click)="rename(d)">Renombrar</button>
                  <button type="button" class="link" (click)="deactivate(d)">Dar de baja</button>
                }
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="5" class="muted">Este activo no tiene documentos.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AssetDocuments implements OnInit {
  readonly assetId = input.required<string>();
  readonly active = input(true);

  private readonly api = inject(DocumentsApi);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly accept = DOCUMENT_ACCEPT;
  protected readonly fmt = dateTimeCl;
  protected readonly canManage = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly docs = signal<AssetDocument[]>([]);
  protected readonly file = signal<File | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<Problem | null>(null);
  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(150)]],
  });

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.api.list(this.assetId()).subscribe({
      next: (d) => this.docs.set(d),
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected pick(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    const tooBig = !!file && file.size > DOCUMENT_MAX_BYTES;
    this.error.set(tooBig ? { status: 400, title: 'El archivo supera los 8 MB' } : null);
    this.file.set(tooBig ? null : file);
    if (file && !tooBig && !this.form.getRawValue().title) {
      this.form.patchValue({ title: file.name.replace(/\.[^.]+$/, '') });
    }
  }

  protected upload(): void {
    const file = this.file();
    if (!file) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.upload(this.assetId(), this.form.getRawValue().title.trim(), file).subscribe({
      next: () => {
        this.busy.set(false);
        this.form.reset({ title: '' });
        this.file.set(null);
        this.load();
      },
      error: (p: Problem) => {
        this.busy.set(false);
        this.error.set(p);
      },
    });
  }

  protected download(doc: AssetDocument): void {
    this.api.download(this.assetId(), doc.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = doc.fileName;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected rename(doc: AssetDocument): void {
    const title = prompt('Nuevo título del documento:', doc.title)?.trim();
    if (!title || title === doc.title) return;
    this.api.rename(this.assetId(), doc, title).subscribe({
      next: () => this.load(),
      error: (p: Problem) => {
        this.error.set(p);
        if (p.status === 409) this.load();
      },
    });
  }

  protected deactivate(doc: AssetDocument): void {
    const reason = prompt(`Motivo para dar de baja «${doc.title}»:`)?.trim();
    if (!reason) return;
    this.api.deactivate(this.assetId(), doc.id, reason).subscribe({
      next: () => this.load(),
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected size(bytes: number): string {
    return bytes >= 1024 * 1024
      ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
      : `${Math.max(1, Math.ceil(bytes / 1024))} KB`;
  }
}
