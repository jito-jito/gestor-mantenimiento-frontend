import { HttpClient, HttpParams } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/auth.service';
import { Page, Problem } from '../../../shared/models/api';
import {
  EXECUTION_STATUS_LABELS,
  PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
} from '../../../shared/models/labels';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { addDays, dateCl, dateTimeCl, todayCl } from '../../../shared/utils/format';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

interface MyTicket {
  id: string;
  code: string;
  title: string;
  priority: string;
  status: string;
  assetCode: string;
  assetName: string;
  createdAt: string;
}

interface MyExecution {
  id: string;
  planName: string;
  scheduledFor: string;
  status: string;
  assetCode: string;
  assetName: string;
}

const PRIORITY_ORDER: Record<string, number> = { EMERGENCY: 0, URGENT: 1, NORMAL: 2 };

/** Technician home: incidents assigned to me and my preventive work for the next 14 days. */
@Component({
  selector: 'app-mis-tareas-page',
  imports: [ResponsiveTable, RouterLink, ProblemAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <h1>Mis tareas</h1>
      <a class="button primary" routerLink="/incidencias/nueva">Reportar incidencia</a>
    </header>
    <p class="muted">Hola, {{ name() }}.</p>
    <app-problem-alert [problem]="error()" />

    <div class="stats">
      <div class="card">
        <strong>{{ tickets().length }}</strong> incidencias abiertas
      </div>
      <div class="card">
        <strong>{{ overdue() }}</strong> preventivos vencidos
      </div>
      <div class="card">
        <strong>{{ executions().length }}</strong> preventivos en 14 días
      </div>
    </div>

    <h2>Incidencias asignadas</h2>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Código</th>
            <th scope="col">Título</th>
            <th scope="col">Activo</th>
            <th scope="col">Prioridad</th>
            <th scope="col">Estado</th>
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
                <span class="chip" [attr.data-ticket]="t.status">{{ ticketLabels[t.status] }}</span>
              </td>
              <td class="nowrap">{{ fmt(t.createdAt) }}</td>
            </tr>
          } @empty {
            <tr>
              <td colspan="6" class="muted">No tienes incidencias pendientes.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    <h2>Preventivos</h2>
    <ul class="timeline">
      @for (e of executions(); track e.id) {
        <li>
          <strong>{{ date(e.scheduledFor) }}</strong> ·
          <a [routerLink]="['/preventivos/ejecuciones', e.id]">{{ e.planName }}</a>
          · <span class="mono">{{ e.assetCode }}</span> {{ e.assetName }}
          <span class="chip" [attr.data-exec]="e.status">{{ execLabels[e.status] }}</span>
        </li>
      } @empty {
        <li class="muted">Sin preventivos pendientes en los próximos 14 días.</li>
      }
    </ul>
  `,
})
export class MisTareasPage {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly api = `${environment.apiBaseUrl}/v1`;

  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly ticketLabels = TICKET_STATUS_LABELS;
  protected readonly execLabels = EXECUTION_STATUS_LABELS;
  protected readonly fmt = dateTimeCl;
  protected readonly date = dateCl;
  protected readonly name = computed(() => this.auth.user()?.displayName ?? '');
  protected readonly tickets = signal<MyTicket[]>([]);
  protected readonly executions = signal<MyExecution[]>([]);
  protected readonly overdue = computed(
    () => this.executions().filter((e) => e.status === 'OVERDUE').length,
  );
  protected readonly error = signal<Problem | null>(null);

  constructor() {
    const ticketParams = new HttpParams().set('mine', 'true').set('limit', 100).set('offset', 0);
    this.http.get<Page<MyTicket>>(`${this.api}/tickets`, { params: ticketParams }).subscribe({
      next: (p) =>
        this.tickets.set(
          p.items
            .filter((t) => t.status !== 'CLOSED' && t.status !== 'CANCELLED')
            .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]),
        ),
      error: (p: Problem) => this.error.set(p),
    });
    const today = todayCl();
    const execParams = new HttpParams()
      .set('mine', 'true')
      .set('from', addDays(today, -30))
      .set('to', addDays(today, 14));
    this.http
      .get<MyExecution[]>(`${this.api}/preventive-executions`, { params: execParams })
      .subscribe({
        next: (e) =>
          this.executions.set(
            e
              .filter((x) => ['PLANNED', 'IN_PROGRESS', 'OVERDUE'].includes(x.status))
              .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)),
          ),
        error: (p: Problem) => this.error.set(p),
      });
  }
}
