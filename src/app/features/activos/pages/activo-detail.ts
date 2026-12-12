import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { Problem } from '../../../shared/models/api';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { dateTimeCl } from '../../../shared/utils/format';
import { AssetDocuments } from '../components/asset-documents';
import { AssetSites } from '../components/asset-sites';
import { WorkLogPanel } from '../../../shared/work-logs/work-log-panel';
import { AssetsApi } from '../data-access/assets-api';
import { ASSET_STATUS_LABELS, Asset, AssetHistoryEntry, AssetStatus } from '../models/asset';

type Tab = 'datos' | 'sitios' | 'documentos' | 'bitacoras' | 'historial';

const OPERATION_LABELS: Record<string, string> = {
  CREATE: 'Registro',
  UPDATE: 'Edición',
  DEACTIVATE: 'Baja',
};

/** RF-01: asset record. ADMIN edits it (optimistic locking); ADMIN and AUDITOR see its history. */
@Component({
  selector: 'app-activo-detail',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ProblemAlert,
    AssetDocuments,
    AssetSites,
    WorkLogPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/activos" class="back">← Activos</a>
    @if (asset(); as a) {
      <header class="page-header">
        <h1>
          <span class="mono">{{ a.assetCode }}</span> · {{ a.name }}
        </h1>
        <span class="chip" [attr.data-status]="a.status">{{ statusLabels[a.status] }}</span>
      </header>
      @if (!a.isActive) {
        <p class="alert">Activo dado de baja.</p>
      }
      <div class="tabs" role="tablist">
        @for (t of tabs(); track t.id) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="tab() === t.id"
            (click)="open(t.id)"
          >
            {{ t.label }}
          </button>
        }
      </div>

      @switch (tab()) {
        @case ('datos') {
          @if (canManage() && a.isActive) {
            <form class="card form-grid" [formGroup]="form" (ngSubmit)="save(a)">
              <label>Nombre <input formControlName="name" /></label>
              <label>Modelo <input formControlName="model" /></label>
              <label>
                Estado
                <select formControlName="status">
                  @for (s of statuses; track s) {
                    <option [value]="s">{{ statusLabels[s] }}</option>
                  }
                </select>
              </label>
              <app-problem-alert [problem]="error()" />
              @if (saved()) {
                <p class="muted" role="status">Cambios guardados (versión {{ a.version }}).</p>
              }
              <div class="actions">
                <button type="submit" class="primary" [disabled]="form.invalid || saving()">
                  Guardar cambios
                </button>
              </div>
            </form>
          } @else {
            <dl class="card details">
              <dt>Nombre</dt>
              <dd>{{ a.name }}</dd>
              <dt>Modelo</dt>
              <dd>{{ a.model }}</dd>
              <dt>Registrado</dt>
              <dd>{{ fmt(a.createdAt) }}</dd>
            </dl>
          }
        }
        @case ('sitios') {
          <app-asset-sites [assetId]="a.id" [active]="a.isActive" />
        }
        @case ('documentos') {
          <app-asset-documents [assetId]="a.id" [active]="a.isActive" />
        }
        @case ('bitacoras') {
          <app-work-log-panel [assetId]="a.id" [canWrite]="canManage() && a.isActive" />
        }
        @case ('historial') {
          <app-problem-alert [problem]="error()" />
          <ol class="timeline card">
            @for (h of history(); track h.id) {
              <li>
                <strong>{{ operationLabels[h.operation] }}</strong> · {{ fmt(h.occurredAt) }} ·
                {{ actorNames()[h.actorId] || h.actorId }}
                @for (c of changes(h); track c) {
                  <div class="muted">{{ c }}</div>
                }
                @if (h.operation === 'DEACTIVATE') {
                  <div class="muted">Motivo: {{ h.changeData['reason'] }}</div>
                }
              </li>
            } @empty {
              <li class="muted">Sin cambios registrados.</li>
            }
          </ol>
        }
      }
    } @else {
      <app-problem-alert [problem]="error()" />
      @if (!error()) {
        <p class="muted">Cargando activo…</p>
      }
    }
  `,
})
export class ActivoDetail {
  /** Route parameter (component input binding). */
  readonly id = input.required<string>();

  private readonly api = inject(AssetsApi);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly statusLabels = ASSET_STATUS_LABELS;
  protected readonly statuses = Object.keys(ASSET_STATUS_LABELS) as AssetStatus[];
  protected readonly operationLabels = OPERATION_LABELS;
  protected readonly fmt = dateTimeCl;
  protected readonly canManage = computed(() => this.auth.hasRole('ADMIN'));

  protected readonly asset = signal<Asset | null>(null);
  protected readonly history = signal<AssetHistoryEntry[]>([]);
  protected readonly actorNames = signal<Record<string, string>>({});
  protected readonly error = signal<Problem | null>(null);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly tab = signal<Tab>('datos');
  protected readonly tabs = computed(() => {
    const tabs: { id: Tab; label: string }[] = [
      { id: 'datos', label: 'Datos' },
      { id: 'sitios', label: 'Sitios' },
      { id: 'documentos', label: 'Documentos' },
      { id: 'bitacoras', label: 'Bitácoras' },
    ];
    if (this.auth.hasRole('ADMIN', 'AUDITOR')) tabs.push({ id: 'historial', label: 'Historial' });
    return tabs;
  });

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    model: ['', [Validators.required, Validators.maxLength(120)]],
    status: this.fb.control<AssetStatus>('OPERATIONAL'),
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.api.get(this.id()).subscribe({
      next: (a) => {
        this.asset.set(a);
        this.form.reset({ name: a.name, model: a.model, status: a.status });
      },
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected open(tab: Tab): void {
    this.tab.set(tab);
    this.error.set(null);
    if (tab === 'historial') {
      this.api.history(this.id()).subscribe({
        next: (h) => this.history.set([...h].reverse()),
        error: (p: Problem) => this.error.set(p),
      });
      // Without access to the user list the history still shows, with the identity id.
      this.api
        .actorNames()
        .subscribe({ next: (names) => this.actorNames.set(names), error: () => undefined });
    }
  }

  /** DEF-05: what each history entry changed, as «Campo: anterior → nuevo» (CP-20, CP-24). */
  protected changes(h: AssetHistoryEntry): string[] {
    const before = (h.changeData['before'] ?? {}) as Partial<Record<string, string>>;
    const after = (h.changeData['after'] ?? {}) as Partial<Record<string, string>>;
    const show = (field: string, value?: string) =>
      field === 'status' && value ? this.statusLabels[value as AssetStatus] : (value ?? '—');
    const fields: [string, string][] = [
      ['name', 'Nombre'],
      ['model', 'Modelo'],
      ['status', 'Estado'],
    ];
    if (h.operation === 'CREATE') {
      return [`Estado inicial: ${show('status', after['status'])}`];
    }
    if (h.operation !== 'UPDATE') return [];
    return fields
      .filter(([f]) => before[f] !== after[f])
      .map(([f, label]) => `${label}: ${show(f, before[f])} → ${show(f, after[f])}`);
  }

  protected save(a: Asset): void {
    this.saving.set(true);
    this.error.set(null);
    this.saved.set(false);
    this.api.update(a.id, { ...this.form.getRawValue(), version: a.version }).subscribe({
      next: (updated) => {
        this.asset.set(updated);
        this.saving.set(false);
        this.saved.set(true);
      },
      error: (p: Problem) => {
        this.saving.set(false);
        this.error.set(p);
        if (p.status === 409) this.load();
      },
    });
  }
}
