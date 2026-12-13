import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { Problem } from '../../../shared/models/api';
import { NOTICE_STATUS_LABELS, NOTICE_TYPE_LABELS } from '../../../shared/models/labels';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { dateTimeCl } from '../../../shared/utils/format';
import { NoticesApi, PAGE_SIZE } from '../data-access/notices-api';
import { Pager } from '../../../shared/ui/pager';
import { Notification, NotificationStatus, NoticeRequest } from '../models/notice';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

type Tab = 'avisos' | 'cola';

/**
 * RF-05 (ADMIN): e-mail notices with their delivery attempts, manual notices, resend and annul.
 * "Cola" shows the requests Maintenance could not hand over yet (outbox, architecture 6.4).
 */
@Component({
  selector: 'app-avisos-page',
  imports: [ResponsiveTable, ReactiveFormsModule, ProblemAlert, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <h1>Avisos por correo</h1>
      <button type="button" class="primary" (click)="openForm(null)">Nuevo aviso</button>
    </header>
    <div class="tabs" role="tablist">
      <button
        type="button"
        role="tab"
        [attr.aria-selected]="tab() === 'avisos'"
        (click)="tab.set('avisos')"
      >
        Avisos
      </button>
      <button
        type="button"
        role="tab"
        [attr.aria-selected]="tab() === 'cola'"
        (click)="openQueue()"
      >
        Cola de envío
      </button>
    </div>
    <app-problem-alert [problem]="error()" />
    @if (info()) {
      <p class="muted" role="status">{{ info() }}</p>
    }

    @if (showForm()) {
      <form class="card form-grid" [formGroup]="form" (ngSubmit)="save()" aria-label="Aviso">
        <label
          >Destinatario
          <input type="email" formControlName="recipient" placeholder="nombre@empresa.cl"
        /></label>
        @if (!editing()) {
          <label>Nombre <input formControlName="recipientName" /></label>
        }
        <label class="wide">Asunto <input formControlName="subject" /></label>
        <label class="wide">Mensaje <textarea formControlName="body" rows="5"></textarea></label>
        @if (form.touched && form.invalid) {
          <span class="field-error wide"
            >Revisa el correo, el asunto (3 a 200) y el mensaje (3 a 5000).</span
          >
        }
        <div class="actions">
          <button type="button" (click)="showForm.set(false)">Cancelar</button>
          <button type="submit" class="primary" [disabled]="busy()">
            {{ editing() ? 'Guardar cambios' : 'Enviar aviso' }}
          </button>
        </div>
      </form>
    }

    @if (tab() === 'avisos') {
      <form class="toolbar" (submit)="$event.preventDefault(); load()" role="search">
        <label class="sr-only" for="notice-search">Buscar</label>
        <input
          id="notice-search"
          [formControl]="search"
          placeholder="Buscar por destinatario o asunto"
        />
        <label class="sr-only" for="notice-status">Estado</label>
        <select id="notice-status" [formControl]="statusFilter" (change)="load()">
          <option value="">Todos los estados</option>
          @for (s of statuses; track s) {
            <option [value]="s">{{ statusLabels[s] }}</option>
          }
        </select>
        <button type="submit">Buscar</button>
      </form>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Tipo</th>
              <th scope="col">Destinatario</th>
              <th scope="col">Asunto</th>
              <th scope="col">Estado</th>
              <th scope="col">Intentos</th>
              <th scope="col">Creado</th>
              <th scope="col"><span class="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            @for (n of notices(); track n.id) {
              <tr>
                <td>{{ typeLabels[n.notificationType] || n.notificationType }}</td>
                <td>{{ n.recipientName || n.recipient }}</td>
                <td>{{ n.subject }}</td>
                <td>
                  <span class="chip" [attr.data-notice]="n.status">{{
                    statusLabels[n.status]
                  }}</span>
                </td>
                <td>{{ n.attempts }}</td>
                <td class="nowrap">{{ fmt(n.createdAt) }}</td>
                <td>
                  <button type="button" class="link" (click)="show(n)">Detalle</button>
                  @if (n.status === 'failed' || n.status === 'uncertain' || n.status === 'sent') {
                    <button type="button" class="link" (click)="resend(n)">Reenviar</button>
                  }
                  @if (n.status === 'pending' || n.status === 'failed') {
                    <button type="button" class="link" (click)="openForm(n)">Editar</button>
                    <button type="button" class="link" (click)="annul(n)">Anular</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="muted">No hay avisos para mostrar.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager [offset]="offset()" [limit]="pageSize" [total]="total()" (page)="load($event)" />

      @if (selected(); as n) {
        <section class="card" aria-labelledby="notice-title">
          <h2 id="notice-title">{{ n.subject }}</h2>
          <p class="muted">Para {{ n.recipientName || '' }} &lt;{{ n.recipient }}&gt;</p>
          <p class="pre">{{ n.body }}</p>
          @if (n.lastError) {
            <p class="alert">Último error: {{ n.lastError }}</p>
          }
          @if (n.status === 'uncertain') {
            <p class="muted">
              Estado incierto: el proveedor no respondió a tiempo. Confirma con el destinatario que
              no le llegó antes de reenviar.
            </p>
          }
          <h3>Intentos de entrega</h3>
          <ol class="timeline">
            @for (d of n.deliveries ?? []; track d.id) {
              <li>
                Intento {{ d.attempt }} · {{ statusLabels[d.status] || d.status }} ·
                {{ d.provider }}
                <span class="muted"> · {{ fmt(d.startedAt) }}</span>
                @if (d.error) {
                  — {{ d.error }}
                }
              </li>
            } @empty {
              <li class="muted">Aún sin intentos.</li>
            }
          </ol>
          <div class="actions">
            <button type="button" (click)="selected.set(null)">Cerrar</button>
          </div>
        </section>
      }
    } @else {
      <p class="muted">
        Avisos que Mantenimiento aún no entregó al servicio de avisos. Se reintentan solos (1, 2, 4,
        8 y 16 minutos); tras 5 intentos quedan fallidos y se pueden reintentar aquí.
      </p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Tipo</th>
              <th scope="col">Estado</th>
              <th scope="col">Intentos</th>
              <th scope="col">Próximo intento</th>
              <th scope="col">Error</th>
              <th scope="col"><span class="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            @for (r of queue(); track r.id) {
              <tr>
                <td>{{ typeLabels[r.notificationType] || r.notificationType }}</td>
                <td>{{ statusLabels[r.status] || r.status }}</td>
                <td>{{ r.attempts }}</td>
                <td class="nowrap">{{ fmt(r.nextAttemptAt) }}</td>
                <td>{{ r.lastError || '—' }}</td>
                <td>
                  @if (r.status !== 'DELIVERED') {
                    <button type="button" class="link" (click)="retry(r)">Reintentar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="muted">No hay avisos pendientes de entrega.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class AvisosPage {
  private readonly api = inject(NoticesApi);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly statusLabels = NOTICE_STATUS_LABELS;
  protected readonly typeLabels = NOTICE_TYPE_LABELS;
  protected readonly statuses: NotificationStatus[] = [
    'pending',
    'sent',
    'failed',
    'uncertain',
    'cancelled',
  ];
  protected readonly fmt = dateTimeCl;

  protected readonly tab = signal<Tab>('avisos');
  protected readonly notices = signal<Notification[]>([]);
  protected readonly queue = signal<NoticeRequest[]>([]);
  protected readonly selected = signal<Notification | null>(null);
  protected readonly editing = signal<Notification | null>(null);
  protected readonly showForm = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<Problem | null>(null);
  protected readonly info = signal('');

  protected readonly search = this.fb.control('');
  protected readonly statusFilter = this.fb.control<NotificationStatus | ''>('');
  protected readonly form = this.fb.group({
    recipient: ['', [Validators.required, Validators.email]],
    recipientName: ['', Validators.maxLength(120)],
    subject: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
    body: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(5000)]],
  });

  constructor() {
    this.load();
  }

  protected readonly pageSize = PAGE_SIZE;
  protected readonly offset = signal(0);
  protected readonly total = signal(0);

  protected load(offset = 0): void {
    this.error.set(null);
    this.api
      .list(this.search.value.trim() || undefined, this.statusFilter.value || undefined, offset)
      .subscribe({
        next: (p) => {
          this.notices.set(p.items);
          this.offset.set(p.offset);
          this.total.set(p.total);
        },
        error: (p: Problem) => this.error.set(p),
      });
  }

  protected openQueue(): void {
    this.tab.set('cola');
    this.api.requests().subscribe({
      next: (p) => this.queue.set(p.items.filter((r) => r.status !== 'DELIVERED')),
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected show(n: Notification): void {
    this.api.get(n.id).subscribe({
      next: (full) => this.selected.set(full),
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected openForm(n: Notification | null): void {
    this.editing.set(n);
    this.form.reset({
      recipient: n?.recipient ?? '',
      recipientName: n?.recipientName ?? '',
      subject: n?.subject ?? '',
      body: n?.body ?? '',
    });
    this.showForm.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const n = this.editing();
    const body = { recipient: v.recipient.trim(), subject: v.subject.trim(), body: v.body.trim() };
    this.act(
      n
        ? this.api.update(n, body)
        : this.api.create({ ...body, recipientName: v.recipientName.trim() || undefined }),
      n ? 'Aviso actualizado.' : 'Aviso creado; se enviará en segundos.',
      () => this.showForm.set(false),
    );
  }

  protected resend(n: Notification): void {
    if (
      n.status === 'uncertain' &&
      !confirm('¿Confirmaste que el aviso no llegó? Se enviará de nuevo.')
    ) {
      return;
    }
    this.act(this.api.resend(n.id), 'Aviso reenviado a la cola de envío.');
  }

  protected annul(n: Notification): void {
    const reason = prompt('Motivo para anular el aviso (al menos 5 caracteres):')?.trim();
    if (!reason) return;
    this.act(this.api.annul(n.id, reason), 'Aviso anulado.');
  }

  protected retry(r: NoticeRequest): void {
    this.busy.set(true);
    this.api.retryRequest(r.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set('Reintento programado.');
        this.openQueue();
      },
      error: (p: Problem) => {
        this.busy.set(false);
        this.error.set(p);
      },
    });
  }

  private act(request: Observable<unknown>, message: string, after?: () => void): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set('');
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set(message);
        after?.();
        this.selected.set(null);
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
