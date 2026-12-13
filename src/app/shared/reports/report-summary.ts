import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from '../models/labels';
import { dateCl, minutesLabel } from '../utils/format';
import { ResponsiveTable } from '../ui/responsive-table';

/** GET /v1/reports/summary (Maintenance Service, RF-04). */
export interface ReportSummary {
  from: string;
  to: string;
  ticketsByStatus: { status: string; tickets: number }[];
  failuresByAsset: { assetId: string; assetCode: string; assetName: string; failures: number }[];
  avgResponseMinutes: { priority: string; tickets: number; avgMinutes: number | null }[];
  avgRepairMinutes: { priority: string; tickets: number; avgMinutes: number | null }[];
  preventiveCompliance: {
    scheduled: number;
    done: number;
    doneOnTime: number;
    overdue: number;
    compliancePercent: number | null;
  } | null;
}

/**
 * KPI view of the summary, shared by the admin panel and the reports screen.
 * Bars are plain HTML with the value written next to them (never color alone).
 */
@Component({
  selector: 'app-report-summary',
  imports: [ResponsiveTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = summary();
    <p class="muted">Período: {{ date(s.from) }} al {{ date(s.to) }} (hora de Chile)</p>
    <div class="stats">
      <div class="card">
        <strong>{{ totalTickets() }}</strong> incidencias creadas
      </div>
      <div class="card">
        <strong
          >{{ s.preventiveCompliance?.compliancePercent ?? '—'
          }}{{
            s.preventiveCompliance?.compliancePercent !== null && s.preventiveCompliance ? ' %' : ''
          }}</strong
        >
        cumplimiento preventivo
      </div>
      <div class="card">
        <strong>{{ s.preventiveCompliance?.overdue ?? 0 }}</strong> preventivos vencidos
      </div>
    </div>

    <div class="report-grid">
      <section class="card">
        <h2>Incidencias por estado</h2>
        <ul class="bars">
          @for (r of s.ticketsByStatus; track r.status) {
            <li>
              <span>{{ statusLabels[r.status] || r.status }}</span>
              <span class="bar" [style.width.%]="pct(r.tickets, maxStatus())"></span>
              <strong>{{ r.tickets }}</strong>
            </li>
          } @empty {
            <li class="muted">Sin incidencias en el período.</li>
          }
        </ul>
      </section>

      <section class="card">
        <h2>Activos con más fallas</h2>
        <ul class="bars">
          @for (r of s.failuresByAsset; track r.assetId) {
            <li>
              <span
                ><span class="mono">{{ r.assetCode }}</span> {{ r.assetName }}</span
              >
              <span class="bar" [style.width.%]="pct(r.failures, maxFailures())"></span>
              <strong>{{ r.failures }}</strong>
            </li>
          } @empty {
            <li class="muted">Sin fallas registradas.</li>
          }
        </ul>
      </section>

      <section class="card">
        <h2>Tiempos promedio por prioridad</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Prioridad</th>
                <th scope="col">Respuesta</th>
                <th scope="col">Reparación</th>
              </tr>
            </thead>
            <tbody>
              @for (p of priorities; track p) {
                <tr>
                  <td>{{ priorityLabels[p] }}</td>
                  <td>{{ avg(s.avgResponseMinutes, p) }}</td>
                  <td>{{ avg(s.avgRepairMinutes, p) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="muted">
          Respuesta: de la creación al primer paso a «En curso». Reparación: de «En curso» al cierre
          aprobado.
        </p>
      </section>

      @if (s.preventiveCompliance; as c) {
        <section class="card">
          <h2>Mantenimiento preventivo</h2>
          <dl class="details">
            <dt>Programadas</dt>
            <dd>{{ c.scheduled }}</dd>
            <dt>Realizadas</dt>
            <dd>{{ c.done }}</dd>
            <dt>A tiempo</dt>
            <dd>{{ c.doneOnTime }}</dd>
            <dt>Vencidas</dt>
            <dd>{{ c.overdue }}</dd>
          </dl>
        </section>
      }
    </div>
  `,
})
export class ReportSummaryView {
  readonly summary = input.required<ReportSummary>();

  protected readonly statusLabels = TICKET_STATUS_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly priorities = ['EMERGENCY', 'URGENT', 'NORMAL'];
  protected readonly date = dateCl;
  protected readonly totalTickets = computed(() =>
    this.summary().ticketsByStatus.reduce((sum, r) => sum + r.tickets, 0),
  );
  protected readonly maxStatus = computed(() =>
    Math.max(1, ...this.summary().ticketsByStatus.map((r) => r.tickets)),
  );
  protected readonly maxFailures = computed(() =>
    Math.max(1, ...this.summary().failuresByAsset.map((r) => r.failures)),
  );

  protected pct(value: number, max: number): number {
    return Math.round((value / max) * 100);
  }

  protected avg(rows: { priority: string; avgMinutes: number | null }[], priority: string): string {
    const row = rows.find((r) => r.priority === priority);
    return row?.avgMinutes === null || row?.avgMinutes === undefined
      ? '—'
      : minutesLabel(row.avgMinutes);
  }
}
