import { HttpClient, HttpParams } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page, Problem } from '../models/api';
import { ProblemAlert } from '../ui/problem-alert';
import { dateTimeCl, minutesLabel } from '../utils/format';

/** Work log entry (RF-03) from the Maintenance Service. */
export interface WorkLog {
  id: string;
  ticketId: string | null;
  executionId: string | null;
  authorId: string;
  authorName: string | null;
  description: string;
  minutesSpent: number | null;
  isActive: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkLogRevision {
  id: string;
  revision: number;
  operation: 'CREATE' | 'UPDATE' | 'DEACTIVATE';
  description: string;
  minutesSpent: number | null;
  occurredAt: string;
}

const PAGE_SIZE = 100;

const OPERATION_LABELS: Record<string, string> = {
  CREATE: 'Registro',
  UPDATE: 'Edición',
  DEACTIVATE: 'Baja',
};

/**
 * RF-03: the work log of an incident or a preventive execution. Shared by both features.
 * Every edit is kept as a revision; the backend decides who can write and edit.
 */
@Component({
  selector: 'app-work-log-panel',
  imports: [ReactiveFormsModule, ProblemAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Bitácora</h2>
    <app-problem-alert [problem]="error()" />
    @if (canWrite()) {
      <form
        class="card form-grid"
        [formGroup]="form"
        (ngSubmit)="save()"
        aria-label="Registro de bitácora"
      >
        <label class="wide">
          {{ editing() ? 'Editar registro' : 'Trabajo realizado' }}
          <textarea
            formControlName="description"
            rows="3"
            placeholder="Qué se revisó, qué se cambió, repuestos usados…"
          ></textarea>
          @if (form.controls.description.touched && form.controls.description.invalid) {
            <span class="field-error">Describe el trabajo (3 a 4000 caracteres).</span>
          }
        </label>
        <label>
          Minutos dedicados
          <input type="number" min="0" max="10000" formControlName="minutesSpent" />
        </label>
        <div class="actions">
          @if (editing()) {
            <button type="button" (click)="cancelEdit()">Cancelar edición</button>
          }
          <button type="submit" class="primary" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : editing() ? 'Guardar cambios' : 'Agregar a la bitácora' }}
          </button>
        </div>
      </form>
    }
    <ol class="timeline">
      @for (log of logs(); track log.id) {
        <li>
          <p class="pre">{{ log.description }}</p>
          <span class="muted">
            {{ log.authorName || '—' }} · {{ fmt(log.createdAt) }} · {{ minutes(log.minutesSpent) }}
            @if (log.version > 1) {
              · editado {{ fmt(log.updatedAt) }}
            }
          </span>
          <div>
            @if (canWrite()) {
              <button type="button" class="link" (click)="edit(log)">Editar</button>
              <button type="button" class="link" (click)="askDeactivate(log)">Dar de baja</button>
            }
            @if (log.version > 1) {
              <button type="button" class="link" (click)="toggleRevisions(log)">
                {{ revisionsOf() === log.id ? 'Ocultar versiones' : 'Ver versiones' }}
              </button>
            }
          </div>
          @if (deactivating() === log.id) {
            <div class="card" role="group" aria-label="Dar de baja el registro">
              <p class="muted">
                El registro deja de verse en la bitácora; queda en el historial de versiones.
              </p>
              <label>
                Motivo (al menos 5 caracteres)
                <textarea [formControl]="reason" rows="2"></textarea>
              </label>
              <div class="actions">
                <button type="button" (click)="deactivating.set(null)">Volver</button>
                <button
                  type="button"
                  class="primary"
                  [disabled]="reason.invalid || saving()"
                  (click)="deactivate(log)"
                >
                  Confirmar baja
                </button>
              </div>
            </div>
          }
          @if (revisionsOf() === log.id) {
            <ul>
              @for (r of revisions(); track r.id) {
                <li>
                  <strong>{{ opLabels[r.operation] }} {{ r.revision }}</strong>
                  <span class="muted">
                    · {{ fmt(r.occurredAt) }} · {{ minutes(r.minutesSpent) }}</span
                  >
                  <p class="pre">{{ r.description }}</p>
                </li>
              }
            </ul>
          }
        </li>
      } @empty {
        <li class="muted">Aún no hay registros en la bitácora.</li>
      }
    </ol>
    @if (logs().length < total()) {
      <p>
        <button type="button" (click)="loadMore()">
          Cargar más ({{ logs().length }} de {{ total() }})
        </button>
      </p>
    }
  `,
})
export class WorkLogPanel implements OnInit {
  readonly ticketId = input<string>();
  readonly executionId = input<string>();
  /** Asset record: every log of the asset, from incidents, preventive work or the asset itself. */
  readonly assetId = input<string>();
  /** Whether the current user can add and edit entries (state and role, decided by the parent). */
  readonly canWrite = input(false);

  private readonly http = inject(HttpClient);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/work-logs`;

  protected readonly fmt = dateTimeCl;
  protected readonly minutes = minutesLabel;
  protected readonly opLabels = OPERATION_LABELS;
  protected readonly logs = signal<WorkLog[]>([]);
  /** H09: the API returns 100 per page; «Cargar más» brings the next ones. */
  protected readonly total = signal(0);
  protected readonly deactivating = signal<string | null>(null);
  protected readonly reason = this.fb.control('', [
    Validators.required,
    Validators.minLength(5),
    Validators.maxLength(500),
  ]);
  protected readonly revisions = signal<WorkLogRevision[]>([]);
  protected readonly revisionsOf = signal<string | null>(null);
  protected readonly editing = signal<WorkLog | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<Problem | null>(null);
  protected readonly form = this.fb.group({
    description: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(4000)]],
    minutesSpent: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(10_000)]),
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.fetch(0);
  }

  protected loadMore(): void {
    this.fetch(this.logs().length);
  }

  private fetch(offset: number): void {
    let params = new HttpParams().set('limit', PAGE_SIZE).set('offset', offset);
    const ticketId = this.ticketId();
    const executionId = this.executionId();
    if (ticketId) params = params.set('ticketId', ticketId);
    if (executionId) params = params.set('executionId', executionId);
    const assetId = this.assetId();
    if (assetId) params = params.set('assetId', assetId);
    this.http.get<Page<WorkLog>>(this.baseUrl, { params }).subscribe({
      next: (p) => {
        this.logs.set(offset ? [...this.logs(), ...p.items] : p.items);
        this.total.set(p.total);
      },
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected askDeactivate(log: WorkLog): void {
    this.error.set(null);
    this.reason.reset('');
    this.deactivating.set(log.id);
  }

  /** H07: logical deactivation with a reason (DELETE /work-logs/:id); the author or an admin. */
  protected deactivate(log: WorkLog): void {
    this.saving.set(true);
    this.error.set(null);
    this.http
      .delete<void>(`${this.baseUrl}/${log.id}`, { body: { reason: this.reason.value.trim() } })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.deactivating.set(null);
          if (this.editing()?.id === log.id) this.cancelEdit();
          this.revisionsOf.set(null);
          this.load();
        },
        error: (p: Problem) => {
          this.saving.set(false);
          this.error.set(p);
        },
      });
  }

  protected edit(log: WorkLog): void {
    this.editing.set(log);
    this.form.reset({ description: log.description, minutesSpent: log.minutesSpent });
  }

  protected cancelEdit(): void {
    this.editing.set(null);
    this.form.reset({ description: '', minutesSpent: null });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const minutesSpent =
      v.minutesSpent === null || (v.minutesSpent as unknown) === ''
        ? undefined
        : Math.trunc(v.minutesSpent);
    const log = this.editing();
    const request: Observable<WorkLog> = log
      ? this.http.put<WorkLog>(`${this.baseUrl}/${log.id}`, {
          description: v.description.trim(),
          minutesSpent,
          version: log.version,
        })
      : this.http.post<WorkLog>(
          this.baseUrl,
          {
            ticketId: this.ticketId(),
            executionId: this.executionId(),
            assetId: this.ticketId() || this.executionId() ? undefined : this.assetId(),
            description: v.description.trim(),
            minutesSpent,
          },
          { headers: { 'Idempotency-Key': crypto.randomUUID() } },
        );
    this.saving.set(true);
    this.error.set(null);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.cancelEdit();
        this.revisionsOf.set(null);
        this.load();
      },
      error: (p: Problem) => {
        this.saving.set(false);
        this.error.set(p);
        if (p.status === 409) this.load();
      },
    });
  }

  protected toggleRevisions(log: WorkLog): void {
    if (this.revisionsOf() === log.id) {
      this.revisionsOf.set(null);
      return;
    }
    this.http.get<WorkLogRevision[]>(`${this.baseUrl}/${log.id}/revisions`).subscribe({
      next: (r) => {
        this.revisions.set(r);
        this.revisionsOf.set(log.id);
      },
      error: (p: Problem) => this.error.set(p),
    });
  }
}
