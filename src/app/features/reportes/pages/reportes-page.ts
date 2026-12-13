import { HttpClient, HttpParams } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { environment } from '../../../../environments/environment';
import { Page, Problem } from '../../../shared/models/api';
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from '../../../shared/models/labels';
import { ReportSummary, ReportSummaryView } from '../../../shared/reports/report-summary';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { addDays, dateTimeCl, todayCl } from '../../../shared/utils/format';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

type ReportType =
  | 'FAILURES_BY_ASSET'
  | 'AVG_RESPONSE_TIME'
  | 'AVG_REPAIR_TIME'
  | 'TICKETS_BY_STATUS'
  | 'PREVENTIVE_COMPLIANCE';

interface ReportDefinition {
  id: string;
  name: string;
  type: ReportType;
  params: { from?: string; to?: string; priority?: string; top?: number };
  version: number;
  updatedAt: string;
}

interface ReportResult {
  report: ReportDefinition;
  from: string;
  to: string;
  generatedAt: string;
  rows: Record<string, unknown>[];
}

const TYPE_LABELS: Record<ReportType, string> = {
  FAILURES_BY_ASSET: 'Fallas por activo',
  AVG_RESPONSE_TIME: 'Tiempo promedio de respuesta',
  AVG_REPAIR_TIME: 'Tiempo promedio de reparación',
  TICKETS_BY_STATUS: 'Incidencias por estado',
  PREVENTIVE_COMPLIANCE: 'Cumplimiento preventivo',
};

const COLUMN_LABELS: Record<string, string> = {
  assetCode: 'Activo',
  assetName: 'Nombre',
  failures: 'Fallas',
  priority: 'Prioridad',
  tickets: 'Incidencias',
  avgMinutes: 'Promedio (min)',
  status: 'Estado',
  scheduled: 'Programadas',
  done: 'Realizadas',
  doneOnTime: 'A tiempo',
  overdue: 'Vencidas',
  compliancePercent: 'Cumplimiento %',
};

/** RF-04: indicators for a period and saved report definitions (ADMIN and AUDITOR). */
@Component({
  selector: 'app-reportes-page',
  imports: [ResponsiveTable, ReactiveFormsModule, ProblemAlert, ReportSummaryView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header"><h1>Reportes e indicadores</h1></header>
    <form class="toolbar" [formGroup]="range" (ngSubmit)="loadSummary()" aria-label="Período">
      <label>Desde <input type="date" formControlName="from" /></label>
      <label>Hasta <input type="date" formControlName="to" /></label>
      <button type="submit">Calcular</button>
    </form>
    <app-problem-alert [problem]="error()" />
    @if (summary(); as s) {
      <app-report-summary [summary]="s" />
    } @else if (!error()) {
      <p class="muted" aria-live="polite">Calculando indicadores…</p>
    }

    <h2>Reportes guardados</h2>
    <form class="card form-grid" [formGroup]="form" (ngSubmit)="save()" aria-label="Nuevo reporte">
      <label>Nombre <input formControlName="name" placeholder="Fallas del trimestre" /></label>
      <label>
        Tipo
        <select formControlName="type">
          @for (t of types; track t) {
            <option [value]="t">{{ typeLabels[t] }}</option>
          }
        </select>
      </label>
      <label>Desde <input type="date" formControlName="from" /></label>
      <label>Hasta <input type="date" formControlName="to" /></label>
      <label>
        Prioridad
        <select formControlName="priority">
          <option value="">Todas</option>
          @for (p of priorities; track p) {
            <option [value]="p">{{ priorityLabels[p] }}</option>
          }
        </select>
      </label>
      <div class="actions">
        <button type="submit" class="primary" [disabled]="form.invalid">Guardar reporte</button>
      </div>
    </form>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Nombre</th>
            <th scope="col">Tipo</th>
            <th scope="col">Actualizado</th>
            <th scope="col"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          @for (r of reports(); track r.id) {
            <tr>
              <td>{{ r.name }}</td>
              <td>{{ typeLabels[r.type] }}</td>
              <td class="nowrap">{{ fmt(r.updatedAt) }}</td>
              <td>
                <button type="button" class="link" (click)="run(r)">Ver resultados</button>
                <button type="button" class="link" (click)="deactivate(r)">Dar de baja</button>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="4" class="muted">No hay reportes guardados.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    @if (result(); as res) {
      <section class="card" aria-live="polite">
        <h2>{{ res.report.name }}</h2>
        <p class="muted">{{ typeLabels[res.report.type] }} · generado {{ fmt(res.generatedAt) }}</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                @for (c of columns(); track c) {
                  <th scope="col">{{ columnLabels[c] || c }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of res.rows; track $index) {
                <tr>
                  @for (c of columns(); track c) {
                    <td>{{ cell(c, row[c]) }}</td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td class="muted">Sin datos para el período.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
})
export class ReportesPage {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly baseUrl = `${environment.apiBaseUrl}/v1/reports`;

  protected readonly typeLabels = TYPE_LABELS;
  protected readonly types = Object.keys(TYPE_LABELS) as ReportType[];
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly priorities = Object.keys(PRIORITY_LABELS);
  protected readonly columnLabels = COLUMN_LABELS;
  protected readonly fmt = dateTimeCl;

  protected readonly summary = signal<ReportSummary | null>(null);
  protected readonly reports = signal<ReportDefinition[]>([]);
  protected readonly result = signal<ReportResult | null>(null);
  protected readonly columns = signal<string[]>([]);
  protected readonly error = signal<Problem | null>(null);

  protected readonly range = this.fb.group({
    from: [addDays(todayCl(), -30)],
    to: [todayCl()],
  });
  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
    type: this.fb.control<ReportType>('FAILURES_BY_ASSET'),
    from: [addDays(todayCl(), -30)],
    to: [todayCl()],
    priority: [''],
  });

  constructor() {
    this.loadSummary();
    this.loadReports();
  }

  protected loadSummary(): void {
    const r = this.range.getRawValue();
    const params = new HttpParams().set('from', r.from).set('to', r.to);
    this.error.set(null);
    this.http.get<ReportSummary>(`${this.baseUrl}/summary`, { params }).subscribe({
      next: (s) => this.summary.set(s),
      error: (p: Problem) => this.error.set(p),
    });
  }

  private loadReports(): void {
    const params = new HttpParams().set('limit', 100).set('offset', 0);
    this.http.get<Page<ReportDefinition>>(this.baseUrl, { params }).subscribe({
      next: (p) => this.reports.set(p.items),
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected save(): void {
    const v = this.form.getRawValue();
    const params: ReportDefinition['params'] = { from: v.from, to: v.to };
    if (v.priority) params.priority = v.priority;
    this.http
      .post<ReportDefinition>(this.baseUrl, { name: v.name.trim(), type: v.type, params })
      .subscribe({
        next: (r) => {
          this.form.controls.name.reset('');
          this.loadReports();
          this.run(r);
        },
        error: (p: Problem) => this.error.set(p),
      });
  }

  protected run(report: ReportDefinition): void {
    this.http.get<ReportResult>(`${this.baseUrl}/${report.id}/results`).subscribe({
      next: (res) => {
        this.columns.set(
          Object.keys(res.rows[0] ?? {}).filter((c) => c !== 'assetId' && c in COLUMN_LABELS),
        );
        this.result.set(res);
      },
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected deactivate(report: ReportDefinition): void {
    const reason = prompt(
      `Motivo para dar de baja «${report.name}» (al menos 5 caracteres):`,
    )?.trim();
    if (!reason) return;
    this.http.delete<void>(`${this.baseUrl}/${report.id}`, { body: { reason } }).subscribe({
      next: () => {
        if (this.result()?.report.id === report.id) this.result.set(null);
        this.loadReports();
      },
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected cell(column: string, value: unknown): string {
    if (value === null || value === undefined) return '—';
    if (column === 'priority') return PRIORITY_LABELS[String(value)] ?? String(value);
    if (column === 'status') return TICKET_STATUS_LABELS[String(value)] ?? String(value);
    return typeof value === 'number' || typeof value === 'string'
      ? String(value)
      : JSON.stringify(value);
  }
}
