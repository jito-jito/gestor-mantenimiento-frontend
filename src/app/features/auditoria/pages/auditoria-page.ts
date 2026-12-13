import { HttpClient, HttpParams } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { environment } from '../../../../environments/environment';
import { Page, Problem } from '../../../shared/models/api';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { dateTimeCl } from '../../../shared/utils/format';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

/** One audited change, as returned by /v1/audit/assets (Asset) or /v1/audit/tickets (Maintenance). */
interface AuditEntry {
  id: string;
  entity: string;
  entityId: string;
  action?: string;
  operation?: string;
  changeData: unknown;
  actorId: string;
  requestId: string | null;
  occurredAt: string;
}

type Source = 'assets' | 'tickets';

const SOURCES: Record<Source, { label: string; entities: Record<string, string> }> = {
  tickets: {
    label: 'Mantenimiento',
    entities: {
      TICKET: 'Incidencias',
      WORK_LOG: 'Bitácoras',
      PREVENTIVE: 'Preventivos',
      USER: 'Usuarios',
    },
  },
  assets: {
    label: 'Activos y catálogos',
    entities: {
      ASSET: 'Activos',
      SITE: 'Sitios',
      ASSET_SITES: 'Sitios de un activo',
      SPARE_PART: 'Repuestos',
      DOCUMENT: 'Documentos',
    },
  },
};

const PAGE_SIZE = 50;

/** Read-only audit trail of both schemas, newest first (ADMIN and AUDITOR). */
@Component({
  selector: 'app-auditoria-page',
  imports: [ResponsiveTable, ReactiveFormsModule, ProblemAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header"><h1>Auditoría</h1></header>
    <p class="muted">
      Registro de solo lectura de cada cambio, con quién lo hizo y su identificador de solicitud.
      Nada de este historial se edita ni se borra.
    </p>
    <form class="toolbar" [formGroup]="filters" (ngSubmit)="load(0)" aria-label="Filtros">
      <label>
        Origen
        <select formControlName="source" (change)="filters.controls.entity.setValue(''); load(0)">
          @for (s of sourceKeys; track s) {
            <option [value]="s">{{ sources[s].label }}</option>
          }
        </select>
      </label>
      <label>
        Entidad
        <select formControlName="entity" (change)="load(0)">
          <option value="">Todas</option>
          @for (e of entityKeys(); track e) {
            <option [value]="e">{{ entityLabels()[e] }}</option>
          }
        </select>
      </label>
      <label>
        Id del registro
        <input formControlName="entityId" class="mono" placeholder="UUID (opcional)" />
      </label>
      <button type="submit">Filtrar</button>
    </form>
    <app-problem-alert [problem]="error()" />
    <p class="muted">{{ total() }} cambio(s)</p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Entidad</th>
            <th scope="col">Acción</th>
            <th scope="col">Registro</th>
            <th scope="col">Usuario</th>
            <th scope="col">Solicitud</th>
            <th scope="col"><span class="sr-only">Detalle</span></th>
          </tr>
        </thead>
        <tbody>
          @for (e of entries(); track e.id) {
            <tr>
              <td class="nowrap">{{ fmt(e.occurredAt) }}</td>
              <td>{{ entityLabels()[e.entity] || e.entity }}</td>
              <td>{{ e.action || e.operation }}</td>
              <td class="mono">{{ e.entityId.slice(0, 8) }}</td>
              <td class="mono">{{ e.actorId.slice(0, 12) }}</td>
              <td class="mono">{{ e.requestId ? e.requestId.slice(0, 8) : '—' }}</td>
              <td>
                <button type="button" class="link" (click)="toggle(e.id)">
                  {{ open() === e.id ? 'Ocultar' : 'Ver cambio' }}
                </button>
              </td>
            </tr>
            @if (open() === e.id) {
              <tr>
                <td colspan="7">
                  <pre class="pre mono">{{ json(e.changeData) }}</pre>
                </td>
              </tr>
            }
          } @empty {
            <tr>
              <td colspan="7" class="muted">Sin cambios registrados.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <div class="actions">
      <button type="button" [disabled]="offset() === 0" (click)="load(offset() - pageSize)">
        Anterior
      </button>
      <button
        type="button"
        [disabled]="offset() + pageSize >= total()"
        (click)="load(offset() + pageSize)"
      >
        Siguiente
      </button>
    </div>
  `,
})
export class AuditoriaPage {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly sources = SOURCES;
  protected readonly sourceKeys = Object.keys(SOURCES) as Source[];
  protected readonly pageSize = PAGE_SIZE;
  protected readonly fmt = dateTimeCl;
  protected readonly filters = this.fb.group({
    source: this.fb.control<Source>('tickets'),
    entity: [''],
    entityId: [''],
  });
  private readonly source = signal<Source>('tickets');
  protected readonly entityLabels = computed(() => SOURCES[this.source()].entities);
  protected readonly entityKeys = computed(() => Object.keys(this.entityLabels()));
  protected readonly entries = signal<AuditEntry[]>([]);
  protected readonly total = signal(0);
  protected readonly offset = signal(0);
  protected readonly open = signal<string | null>(null);
  protected readonly error = signal<Problem | null>(null);

  constructor() {
    this.load(0);
  }

  protected load(offset: number): void {
    const f = this.filters.getRawValue();
    this.source.set(f.source);
    let params = new HttpParams().set('limit', PAGE_SIZE).set('offset', Math.max(0, offset));
    if (f.entity) params = params.set('entity', f.entity);
    if (f.entityId.trim()) params = params.set('entityId', f.entityId.trim());
    this.error.set(null);
    this.http
      .get<Page<AuditEntry>>(`${environment.apiBaseUrl}/v1/audit/${f.source}`, { params })
      .subscribe({
        next: (p) => {
          this.entries.set(p.items);
          this.total.set(p.total);
          this.offset.set(p.offset);
        },
        error: (p: Problem) => this.error.set(p),
      });
  }

  protected toggle(id: string): void {
    this.open.set(this.open() === id ? null : id);
  }

  protected json(value: unknown): string {
    return JSON.stringify(value, null, 2);
  }
}
