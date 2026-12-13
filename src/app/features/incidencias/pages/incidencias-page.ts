import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { Problem } from '../../../shared/models/api';
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from '../../../shared/models/labels';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { dateTimeCl } from '../../../shared/utils/format';
import { TicketsApi } from '../data-access/tickets-api';
import { Ticket, TicketPriority, TicketStatus } from '../models/ticket';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

type LoadState = 'loading' | 'ready' | 'error';

/**
 * RF-02 list. ADMIN and AUDITOR see every incident; a technician sees those assigned to them and
 * those they reported (CP-07). The backend applies the rule; the screen only shows the result.
 */
@Component({
  selector: 'app-incidencias-page',
  imports: [ResponsiveTable, ReactiveFormsModule, RouterLink, ProblemAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <h1>Incidencias</h1>
      @if (canReport()) {
        <a class="button primary" routerLink="/incidencias/nueva">Reportar incidencia</a>
      }
    </header>

    <form class="toolbar" [formGroup]="filters" (ngSubmit)="load()" role="search">
      <label class="sr-only" for="ticket-search">Buscar</label>
      <input id="ticket-search" formControlName="q" placeholder="Buscar por título o activo" />
      <label class="sr-only" for="ticket-status">Estado</label>
      <select id="ticket-status" formControlName="status" (change)="load()">
        <option value="">Todos los estados</option>
        @for (s of statuses; track s) {
          <option [value]="s">{{ statusLabels[s] }}</option>
        }
      </select>
      <label class="sr-only" for="ticket-priority">Prioridad</label>
      <select id="ticket-priority" formControlName="priority" (change)="load()">
        <option value="">Todas las prioridades</option>
        @for (p of priorities; track p) {
          <option [value]="p">{{ priorityLabels[p] }}</option>
        }
      </select>
      <button type="submit">Buscar</button>
    </form>

    @switch (state()) {
      @case ('loading') {
        <p class="muted" aria-live="polite">Cargando incidencias…</p>
      }
      @case ('error') {
        <app-problem-alert [problem]="error()" />
        <button type="button" (click)="load()">Reintentar</button>
      }
      @case ('ready') {
        <p class="muted">{{ total() }} incidencia(s)</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Título</th>
                <th scope="col">Activo</th>
                <th scope="col">Prioridad</th>
                <th scope="col">Estado</th>
                <th scope="col">Técnico</th>
                <th scope="col">Creada</th>
              </tr>
            </thead>
            <tbody>
              @for (t of tickets(); track t.id) {
                <tr>
                  <td class="mono">
                    <a [routerLink]="['/incidencias', t.id]">{{ t.code }}</a>
                  </td>
                  <td>{{ t.title }}</td>
                  <td>
                    <span class="mono">{{ t.assetCode }}</span> {{ t.assetName }}
                  </td>
                  <td>
                    <span class="chip" [attr.data-priority]="t.priority">{{
                      priorityLabels[t.priority]
                    }}</span>
                  </td>
                  <td>
                    <span class="chip" [attr.data-ticket]="t.status">{{
                      statusLabels[t.status]
                    }}</span>
                  </td>
                  <td>{{ t.assignedTechnicianName || 'Sin asignar' }}</td>
                  <td class="nowrap">{{ fmt(t.createdAt) }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="muted">No hay incidencias para mostrar.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
})
export class IncidenciasPage {
  private readonly api = inject(TicketsApi);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly statusLabels = TICKET_STATUS_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly statuses = Object.keys(TICKET_STATUS_LABELS) as TicketStatus[];
  protected readonly priorities = Object.keys(PRIORITY_LABELS) as TicketPriority[];
  protected readonly fmt = dateTimeCl;
  protected readonly canReport = computed(() => this.auth.hasRole('ADMIN', 'TECHNICIAN'));

  protected readonly state = signal<LoadState>('loading');
  protected readonly tickets = signal<Ticket[]>([]);
  protected readonly total = signal(0);
  protected readonly error = signal<Problem | null>(null);
  protected readonly filters = this.fb.group({
    q: [''],
    status: this.fb.control<TicketStatus | ''>(''),
    priority: this.fb.control<TicketPriority | ''>(''),
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    const f = this.filters.getRawValue();
    this.state.set('loading');
    this.api
      .list({
        q: f.q.trim() || undefined,
        status: f.status || undefined,
        // «Todos los estados» (the default) includes closed and cancelled tickets (DEF-11).
        includeInactive: !f.status,
        priority: f.priority || undefined,
      })
      .subscribe({
        next: (page) => {
          this.tickets.set(page.items);
          this.total.set(page.total);
          this.state.set('ready');
        },
        error: (p: Problem) => {
          this.error.set(p);
          this.state.set('error');
        },
      });
  }
}
