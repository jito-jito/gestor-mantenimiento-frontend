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
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { Problem } from '../../../shared/models/api';
import { EXECUTION_STATUS_LABELS } from '../../../shared/models/labels';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { dateCl, dateTimeCl } from '../../../shared/utils/format';
import { WorkLogPanel } from '../../../shared/work-logs/work-log-panel';
import { PreventiveApi } from '../data-access/preventive-api';
import { PreventiveExecution } from '../models/preventive';

/** RF-07: one execution: start, complete (technician in charge or ADMIN), cancel (ADMIN), work log. */
@Component({
  selector: 'app-ejecucion-detail',
  imports: [ReactiveFormsModule, RouterLink, ProblemAlert, WorkLogPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="back" routerLink="/preventivos">← Mantenimiento preventivo</a>
    <app-problem-alert [problem]="error()" />
    @if (execution(); as e) {
      <header class="page-header">
        <h1>{{ e.planName }}</h1>
        <span class="chip" [attr.data-exec]="e.status">{{ statusLabels[e.status] }}</span>
      </header>
      <dl class="details card">
        <dt>Activo</dt>
        <dd>
          <span class="mono">{{ e.assetCode }}</span> {{ e.assetName }}
        </dd>
        <dt>Fecha programada</dt>
        <dd>{{ date(e.scheduledFor) }}</dd>
        <dt>Técnico</dt>
        <dd>{{ e.technicianName || '—' }}</dd>
        <dt>Inicio</dt>
        <dd>{{ fmt(e.startedAt) }}</dd>
        <dt>Término</dt>
        <dd>{{ fmt(e.completedAt) }}</dd>
        @if (e.notes) {
          <dt>Notas</dt>
          <dd class="pre">{{ e.notes }}</dd>
        }
      </dl>
      @if (open() && canWork()) {
        <section class="card">
          <label>
            Notas (opcional)
            <textarea [formControl]="notes" rows="3"></textarea>
          </label>
          <div class="actions start">
            @if (e.status !== 'IN_PROGRESS') {
              <button type="button" [disabled]="busy()" (click)="change('IN_PROGRESS')">
                Iniciar
              </button>
            }
            <button type="button" class="primary" [disabled]="busy()" (click)="change('DONE')">
              Marcar realizada
            </button>
            @if (isAdmin()) {
              <button type="button" [disabled]="busy()" (click)="change('CANCELLED')">
                Cancelar ejecución
              </button>
            }
          </div>
        </section>
      }
      <app-work-log-panel [executionId]="e.id" [canWrite]="open() && canWork()" />
    } @else if (!error()) {
      <p class="muted" aria-live="polite">Cargando…</p>
    }
  `,
})
export class EjecucionDetail implements OnInit {
  readonly id = input.required<string>();

  private readonly api = inject(PreventiveApi);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly statusLabels = EXECUTION_STATUS_LABELS;
  protected readonly fmt = dateTimeCl;
  protected readonly date = dateCl;
  protected readonly execution = signal<PreventiveExecution | null>(null);
  protected readonly error = signal<Problem | null>(null);
  protected readonly busy = signal(false);
  private readonly myId = signal<string | null>(null);
  protected readonly notes = this.fb.control('', Validators.maxLength(2000));

  protected readonly isAdmin = computed(() => this.auth.hasRole('ADMIN'));
  /** PLANNED and OVERDUE (a PLANNED one whose date passed) and IN_PROGRESS accept changes. */
  protected readonly open = computed(() => {
    const s = this.execution()?.status;
    return s === 'PLANNED' || s === 'OVERDUE' || s === 'IN_PROGRESS';
  });
  protected readonly canWork = computed(
    () =>
      this.isAdmin() ||
      (this.auth.hasRole('TECHNICIAN') && this.execution()?.technicianId === this.myId()),
  );

  ngOnInit(): void {
    this.load();
    if (this.auth.hasRole('TECHNICIAN')) this.api.me().subscribe((u) => this.myId.set(u.id));
  }

  private load(): void {
    this.api.execution(this.id()).subscribe({
      next: (e) => {
        this.execution.set(e);
        this.notes.reset(e.notes ?? '');
      },
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected change(status: 'IN_PROGRESS' | 'DONE' | 'CANCELLED'): void {
    const e = this.execution();
    if (!e) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.updateExecution(e, status, this.notes.value.trim()).subscribe({
      next: () => {
        this.busy.set(false);
        this.load();
      },
      error: (p: Problem) => {
        this.busy.set(false);
        this.error.set(p);
        if (p.status === 409) this.load();
      },
    });
  }
}
