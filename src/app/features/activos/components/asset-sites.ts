import { HttpClient, HttpParams } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { forkJoin } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/auth.service';
import { Page, Problem } from '../../../shared/models/api';
import { ProblemAlert } from '../../../shared/ui/problem-alert';

interface SiteOption {
  id: string;
  siteCode: string;
  name: string;
}

/** RF-10: sites where an asset is installed. ADMIN edits the links; the change is audited. */
@Component({
  selector: 'app-asset-sites',
  imports: [ProblemAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-problem-alert [problem]="error()" />
    @if (canManage() && active()) {
      <fieldset class="card">
        <legend>Sitios del activo</legend>
        @for (s of options(); track s.id) {
          <label class="check">
            <input type="checkbox" [checked]="selected().has(s.id)" (change)="toggle(s.id)" />
            <span class="mono">{{ s.siteCode }}</span> {{ s.name }}
          </label>
        } @empty {
          <p class="muted">No hay sitios activos. Créalos en «Sitios».</p>
        }
        <div class="actions">
          <button type="button" class="primary" [disabled]="saving()" (click)="save()">
            {{ saving() ? 'Guardando…' : 'Guardar sitios' }}
          </button>
          @if (saved()) {
            <span class="muted" role="status">Sitios guardados.</span>
          }
        </div>
      </fieldset>
    } @else {
      <ul>
        @for (s of linked(); track s.id) {
          <li>
            <span class="mono">{{ s.siteCode }}</span> {{ s.name }}
          </li>
        } @empty {
          <li class="muted">El activo no está vinculado a ningún sitio.</li>
        }
      </ul>
    }
  `,
})
export class AssetSites implements OnInit {
  readonly assetId = input.required<string>();
  readonly active = input(true);

  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly base = `${environment.apiBaseUrl}/v1`;

  protected readonly canManage = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly options = signal<SiteOption[]>([]);
  protected readonly linked = signal<SiteOption[]>([]);
  protected readonly selected = signal(new Set<string>());
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<Problem | null>(null);

  ngOnInit(): void {
    const linked$ = this.http.get<SiteOption[]>(`${this.base}/assets/${this.assetId()}/sites`);
    if (!this.canManage()) {
      linked$.subscribe({
        next: (s) => this.linked.set(s),
        error: (p: Problem) => this.error.set(p),
      });
      return;
    }
    const params = new HttpParams().set('limit', 100).set('offset', 0);
    forkJoin([
      linked$,
      this.http.get<Page<SiteOption>>(`${this.base}/sites`, { params }),
    ]).subscribe({
      next: ([linked, all]) => {
        this.linked.set(linked);
        this.options.set(all.items);
        this.selected.set(new Set(linked.map((s) => s.id)));
      },
      error: (p: Problem) => this.error.set(p),
    });
  }

  protected toggle(id: string): void {
    const next = new Set(this.selected());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selected.set(next);
    this.saved.set(false);
  }

  protected save(): void {
    this.saving.set(true);
    this.error.set(null);
    this.http
      .put<SiteOption[]>(`${this.base}/assets/${this.assetId()}/sites`, {
        siteIds: [...this.selected()],
      })
      .subscribe({
        next: (s) => {
          this.saving.set(false);
          this.saved.set(true);
          this.linked.set(s);
        },
        error: (p: Problem) => {
          this.saving.set(false);
          this.error.set(p);
        },
      });
  }
}
