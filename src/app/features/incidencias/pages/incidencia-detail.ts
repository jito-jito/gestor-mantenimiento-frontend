import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, debounceTime, distinctUntilChanged, map, startWith, switchMap } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { Problem } from '../../../shared/models/api';
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from '../../../shared/models/labels';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { WorkLogPanel } from '../../../shared/work-logs/work-log-panel';
import { dateTimeCl } from '../../../shared/utils/format';
import { TicketsApi } from '../data-access/tickets-api';
import {
  ACTION_LABELS,
  Option,
  TERMINAL,
  Ticket,
  TicketApproval,
  TicketHistoryEntry,
} from '../models/ticket';

type Panel = 'edit' | 'assign' | 'submit' | 'reject' | 'cancel' | null;

/**
 * RF-02 detail: data, the actions allowed by role and state, and the history.
 * Open → Assigned → In progress → Pending approval → Closed (rejection returns to In progress).
 */
@Component({
  selector: 'app-incidencia-detail',
  imports: [ReactiveFormsModule, RouterLink, ProblemAlert, WorkLogPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="back" routerLink="/incidencias">← Incidencias</a>
    <app-problem-alert [problem]="error()" />
    @if (ticket(); as t) {
      <header class="page-header">
        <h1>
          <span class="mono">{{ t.code }}</span> · {{ t.title }}
        </h1>
        <span class="chip" [attr.data-priority]="t.priority">{{ priorityLabels[t.priority] }}</span>
        <span class="chip" [attr.data-ticket]="t.status">{{ statusLabels[t.status] }}</span>
      </header>

      <dl class="details card">
        <dt>Activo</dt>
        <dd>
          <span class="mono">{{ t.assetCode }}</span> {{ t.assetName }}
        </dd>
        <dt>Reportada por</dt>
        <dd>{{ t.reportedByName || '—' }} · {{ fmt(t.createdAt) }}</dd>
        <dt>Técnico asignado</dt>
        <dd>{{ t.assignedTechnicianName || 'Sin asignar' }}</dd>
        <dt>Inicio del trabajo</dt>
        <dd>{{ fmt(t.startedAt) }}</dd>
        <dt>Cierre</dt>
        <dd>{{ fmt(t.resolvedAt) }}</dd>
        @if (t.cancellationReason) {
          <dt>Motivo de cancelación</dt>
          <dd>{{ t.cancellationReason }}</dd>
        }
        <dt>Descripción</dt>
        <dd class="pre">{{ t.description }}</dd>
      </dl>

      @if (!terminal()) {
        <div class="actions start" aria-label="Acciones">
          @if (isAdmin() && (t.status === 'OPEN' || t.status === 'ASSIGNED')) {
            <button type="button" class="primary" (click)="openPanel('assign')">
              {{ t.assignedTechnicianId ? 'Reasignar' : 'Asignar técnico' }}
            </button>
          }
          @if (isMine() && t.status === 'ASSIGNED') {
            <button type="button" class="primary" [disabled]="busy()" (click)="run(api.start(t))">
              Iniciar trabajo
            </button>
          }
          @if (isMine() && t.status === 'IN_PROGRESS') {
            <button type="button" class="primary" (click)="openPanel('submit')">
              Enviar a aprobación
            </button>
          }
          @if (isAdmin() && t.status === 'PENDING_APPROVAL') {
            <button
              type="button"
              class="primary"
              [disabled]="busy()"
              (click)="run(api.decide(t, 'APPROVE'))"
            >
              Aprobar cierre
            </button>
            <button type="button" (click)="openPanel('reject')">Rechazar cierre</button>
          }
          @if (isAdmin()) {
            <button type="button" (click)="openPanel('edit')">Editar</button>
            <button type="button" (click)="openPanel('cancel')">Cancelar incidencia</button>
          }
        </div>
      }
      @if (isAdmin() && t.priority !== 'NORMAL') {
        <p>
          <button type="button" class="link" (click)="resend(t)">Reenviar avisos fallidos</button>
          @if (info()) {
            <span class="muted" role="status">{{ info() }}</span>
          }
        </p>
      }

      @switch (panel()) {
        @case ('edit') {
          <section class="card" aria-labelledby="edit-title">
            <h2 id="edit-title">Editar incidencia</h2>
            <form class="form-grid" [formGroup]="editForm" aria-label="Editar incidencia">
              <label class="wide">
                Título
                <input formControlName="title" />
                @if (editForm.controls.title.touched && editForm.controls.title.invalid) {
                  <span class="field-error">Escribe un título (3 a 150 caracteres).</span>
                }
              </label>
              <label>
                Prioridad
                <select formControlName="priority">
                  @for (p of priorities; track p) {
                    <option [value]="p">{{ priorityLabels[p] }}</option>
                  }
                </select>
              </label>
              <label class="wide">
                Descripción
                <textarea formControlName="description" rows="4"></textarea>
                @if (
                  editForm.controls.description.touched && editForm.controls.description.invalid
                ) {
                  <span class="field-error">Describe la falla (3 a 4000 caracteres).</span>
                }
              </label>
            </form>
            <p class="muted">El cambio queda en el historial con los valores anterior y nuevo.</p>
            <div class="actions">
              <button type="button" (click)="panel.set(null)">Volver</button>
              <button
                type="button"
                class="primary"
                [disabled]="editForm.invalid || busy()"
                (click)="saveEdit(t)"
              >
                Guardar cambios
              </button>
            </div>
          </section>
        }
        @case ('assign') {
          <section class="card" aria-labelledby="assign-title">
            <h2 id="assign-title">Asignar técnico</h2>
            <label>
              Buscar técnico
              <input type="search" [formControl]="techSearch" placeholder="Nombre o correo" />
            </label>
            <label>
              Técnico
              <select [formControl]="technician">
                <option value="" disabled>Selecciona un técnico</option>
                @for (o of technicians(); track o.id) {
                  <option [value]="o.id">{{ o.label }}</option>
                }
              </select>
            </label>
            <div class="actions">
              <button type="button" (click)="panel.set(null)">Volver</button>
              <button
                type="button"
                class="primary"
                [disabled]="!technician.value || busy()"
                (click)="run(api.assign(t, technician.value))"
              >
                Asignar
              </button>
            </div>
          </section>
        }
        @case ('submit') {
          <section class="card" aria-labelledby="submit-title">
            <h2 id="submit-title">Enviar a aprobación</h2>
            <p class="muted">Registra antes en la bitácora el trabajo realizado.</p>
            <label>
              Nota para el administrador (opcional)
              <textarea [formControl]="note" rows="3"></textarea>
            </label>
            <div class="actions">
              <button type="button" (click)="panel.set(null)">Volver</button>
              <button
                type="button"
                class="primary"
                [disabled]="busy()"
                (click)="run(api.submit(t, note.value.trim()))"
              >
                Enviar
              </button>
            </div>
          </section>
        }
        @case ('reject') {
          <section class="card" aria-labelledby="reject-title">
            <h2 id="reject-title">Rechazar cierre</h2>
            <p class="muted">La incidencia vuelve a «En curso» y se avisa al técnico.</p>
            <label>
              Motivo
              <textarea [formControl]="reason" rows="3"></textarea>
            </label>
            <div class="actions">
              <button type="button" (click)="panel.set(null)">Volver</button>
              <button
                type="button"
                class="primary"
                [disabled]="reason.invalid || busy()"
                (click)="run(api.decide(t, 'REJECT', reason.value.trim()))"
              >
                Rechazar
              </button>
            </div>
          </section>
        }
        @case ('cancel') {
          <section class="card" aria-labelledby="cancel-title">
            <h2 id="cancel-title">Cancelar incidencia</h2>
            <p class="muted">Queda registrada como cancelada, con su motivo. No se borra.</p>
            <label>
              Motivo (al menos 5 caracteres)
              <textarea [formControl]="reason" rows="3"></textarea>
            </label>
            <div class="actions">
              <button type="button" (click)="panel.set(null)">Volver</button>
              <button
                type="button"
                class="primary"
                [disabled]="reason.invalid || busy()"
                (click)="run(api.cancel(t, reason.value.trim()))"
              >
                Confirmar cancelación
              </button>
            </div>
          </section>
        }
      }

      <app-work-log-panel [ticketId]="t.id" [canWrite]="canLog()" />

      <h2>Historial</h2>
      <ol class="timeline">
        @for (h of history(); track h.id) {
          <li>
            <strong>{{ actionLabels[h.action] || h.action }}</strong>
            @if (h.toStatus && h.fromStatus !== h.toStatus) {
              ({{ h.fromStatus ? statusLabels[h.fromStatus] + ' ' : '' }}→
              {{ statusLabels[h.toStatus] }})
            }
            <span class="muted"> · {{ fmt(h.occurredAt) }}</span>
            @if (h.action === 'UPDATE') {
              @for (c of editChanges(h); track c) {
                <br /><span class="muted">{{ c }}</span>
              }
            }
          </li>
        } @empty {
          <li class="muted">Sin movimientos.</li>
        }
      </ol>
      @if (approvals().length) {
        <h3>Decisiones de cierre</h3>
        <ul>
          @for (a of approvals(); track a.id) {
            <li>
              {{ a.decision === 'APPROVED' ? 'Aprobado' : 'Rechazado' }} · {{ fmt(a.decidedAt) }}
              @if (a.reason) {
                — {{ a.reason }}
              }
            </li>
          }
        </ul>
      }
    } @else if (!error()) {
      <p class="muted" aria-live="polite">Cargando incidencia…</p>
    }
  `,
})
export class IncidenciaDetail implements OnInit {
  readonly id = input.required<string>();

  protected readonly api = inject(TicketsApi);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly statusLabels = TICKET_STATUS_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly actionLabels = ACTION_LABELS;
  protected readonly fmt = dateTimeCl;

  protected readonly ticket = signal<Ticket | null>(null);
  protected readonly history = signal<TicketHistoryEntry[]>([]);
  protected readonly approvals = signal<TicketApproval[]>([]);
  protected readonly technicians = signal<Option[]>([]);
  private readonly myId = signal<string | null>(null);
  protected readonly error = signal<Problem | null>(null);
  protected readonly info = signal('');
  protected readonly busy = signal(false);
  protected readonly panel = signal<Panel>(null);

  protected readonly isAdmin = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly isMine = computed(
    () =>
      this.auth.hasRole('TECHNICIAN') &&
      !!this.myId() &&
      this.ticket()?.assignedTechnicianId === this.myId(),
  );
  /**
   * DEF-02: the technician writes the log while the incident is assigned or in progress; once it
   * is sent for approval only an admin adds notes (the API applies the same rule).
   */
  protected readonly canLog = computed(() => {
    const status = this.ticket()?.status;
    if (!status || TERMINAL.includes(status)) return false;
    return this.isAdmin() || (this.isMine() && (status === 'ASSIGNED' || status === 'IN_PROGRESS'));
  });
  protected readonly terminal = computed(() => {
    const t = this.ticket();
    return !t || TERMINAL.includes(t.status);
  });

  protected readonly priorities = Object.keys(PRIORITY_LABELS) as Ticket['priority'][];
  protected readonly editForm = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
    description: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(4000)]],
    priority: this.fb.control<Ticket['priority']>('NORMAL'),
  });
  protected readonly technician = this.fb.control('');
  /** H09: the picker shows 100 technicians at most, so the search box narrows it on the API. */
  protected readonly techSearch = this.fb.control('');
  private techStarted = false;
  private readonly destroyRef = inject(DestroyRef);
  protected readonly note = this.fb.control('', Validators.maxLength(1000));
  protected readonly reason = this.fb.control('', [
    Validators.required,
    Validators.minLength(5),
    Validators.maxLength(500),
  ]);

  ngOnInit(): void {
    this.load();
    if (this.auth.hasRole('TECHNICIAN')) {
      this.api.me().subscribe({ next: (u) => this.myId.set(u.id) });
    }
  }

  private load(): void {
    this.api.get(this.id()).subscribe({
      next: (t) => this.ticket.set(t),
      error: (p: Problem) => this.error.set(p),
    });
    this.api.history(this.id()).subscribe({
      next: (h) => {
        this.history.set(h.history);
        this.approvals.set(h.approvals);
      },
    });
  }

  protected openPanel(panel: Panel): void {
    this.error.set(null);
    this.reason.reset('');
    this.note.reset('');
    this.technician.reset(this.ticket()?.assignedTechnicianId ?? '');
    const current = this.ticket();
    if (panel === 'edit' && current) {
      this.editForm.reset({
        title: current.title,
        description: current.description,
        priority: current.priority,
      });
    }
    if (panel === 'assign' && !this.techStarted) {
      this.techStarted = true;
      this.techSearch.valueChanges
        .pipe(
          startWith(this.techSearch.value),
          debounceTime(300),
          map((q) => q.trim()),
          distinctUntilChanged(),
          switchMap((q) => this.api.technicianOptions(q || undefined)),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe({
          next: (o) => this.technicians.set(o),
          error: (p: Problem) => this.error.set(p),
        });
    }
    this.panel.set(panel);
  }

  protected run(request: Observable<unknown>): void {
    this.busy.set(true);
    this.error.set(null);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.panel.set(null);
        this.load();
      },
      error: (p: Problem) => {
        this.busy.set(false);
        this.error.set(p);
        if (p.status === 409) this.load();
      },
    });
  }

  /** «Campo: anterior → nuevo» for an edit in the history (H07). */
  protected editChanges(h: TicketHistoryEntry): string[] {
    const { before, after } = h.changeData as {
      before?: Record<string, string>;
      after?: Record<string, string>;
    };
    if (!before || !after) return [];
    const fields: [string, string, (v: string) => string][] = [
      ['title', 'Título', (v) => v],
      ['priority', 'Prioridad', (v) => this.priorityLabels[v] ?? v],
      ['description', 'Descripción', (v) => (v.length > 60 ? v.slice(0, 60) + '…' : v)],
    ];
    return fields
      .filter(([k]) => before[k] !== after[k])
      .map(([k, label, show]) => `${label}: ${show(before[k] ?? '')} → ${show(after[k] ?? '')}`);
  }

  protected saveEdit(t: Ticket): void {
    const v = this.editForm.getRawValue();
    this.run(
      this.api.update(t, {
        title: v.title.trim(),
        description: v.description.trim(),
        priority: v.priority,
      }),
    );
  }

  protected resend(t: Ticket): void {
    this.api.resendNotices(t).subscribe({
      next: (r) =>
        this.info.set(
          r.requeued ? `${r.requeued} aviso(s) reencolados.` : 'No había avisos fallidos.',
        ),
      error: (p: Problem) => this.error.set(p),
    });
  }
}
