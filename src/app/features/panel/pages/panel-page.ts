import { HttpClient, HttpParams } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page, Problem } from '../../../shared/models/api';
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from '../../../shared/models/labels';
import { ReportSummary, ReportSummaryView } from '../../../shared/reports/report-summary';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { dateTimeCl } from '../../../shared/utils/format';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

interface QueueTicket {
  id: string;
  code: string;
  title: string;
  priority: string;
  status: string;
  assetCode: string;
  assetName: string;
  assignedTechnicianName: string | null;
  createdAt: string;
}

const PRIORITY_ORDER: Record<string, number> = { EMERGENCY: 0, URGENT: 1, NORMAL: 2 };

/** ADMIN home: what needs a decision now (unassigned and pending approval) and the last 30 days. */
@Component({
  selector: 'app-panel-page',
  imports: [ResponsiveTable, RouterLink, ProblemAlert, ReportSummaryView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <h1>Panel de control</h1>
      <a class="button primary" routerLink="/incidencias/nueva">Reportar incidencia</a>
    </header>
    <app-problem-alert [problem]="error()" />

    <h2>Requiere tu acción</h2>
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
          @for (t of queue(); track t.id) {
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
                <span class="chip" [attr.data-ticket]="t.status">{{ statusLabels[t.status] }}</span>
              </td>
              <td>{{ t.assignedTechnicianName || 'Sin asignar' }}</td>
              <td class="nowrap">{{ fmt(t.createdAt) }}</td>
            </tr>
          } @empty {
            <tr>
              <td colspan="7" class="muted">
                Nada pendiente: no hay incidencias sin asignar ni cierres por aprobar.
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    <h2>Últimos 30 días</h2>
    @if (summary(); as s) {
      <app-report-summary [summary]="s" />
    }
  `,
})
export class PanelPage {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiBaseUrl}/v1`;

  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly statusLabels = TICKET_STATUS_LABELS;
  protected readonly fmt = dateTimeCl;
  protected readonly queue = signal<QueueTicket[]>([]);
  protected readonly summary = signal<ReportSummary | null>(null);
  protected readonly error = signal<Problem | null>(null);

  constructor() {
    const byStatus = (status: string) =>
      this.http.get<Page<QueueTicket>>(`${this.api}/tickets`, {
        params: new HttpParams().set('status', status).set('limit', 50).set('offset', 0),
      });
    forkJoin([byStatus('OPEN'), byStatus('PENDING_APPROVAL')]).subscribe({
      next: ([open, pending]) =>
        this.queue.set(
          [...pending.items, ...open.items].sort(
            (a, b) =>
              PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
              a.createdAt.localeCompare(b.createdAt),
          ),
        ),
      error: (p: Problem) => this.error.set(p),
    });
    this.http.get<ReportSummary>(`${this.api}/reports/summary`).subscribe({
      next: (s) => this.summary.set(s),
      error: (p: Problem) => this.error.set(p),
    });
  }
}
