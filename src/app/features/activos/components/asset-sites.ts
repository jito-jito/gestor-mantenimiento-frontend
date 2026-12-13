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
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, forkJoin, map, skip, switchMap } from 'rxjs';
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
        <label>
          Buscar sitio
          <input
            type="search"
            placeholder="Código o nombre"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
          />
        </label>
        @for (s of options(); track s.id) {
          <label class="check">
            <input type="checkbox" [checked]="selected().has(s.id)" (change)="toggle(s.id)" />
            <span class="mono">{{ s.siteCode }}</span> {{ s.name }}
          </label>
        } @empty {
          <p class="muted">
            {{
              query()
                ? 'Ningún sitio coincide con la búsqueda.'
                : 'No hay sitios activos. Créalos en «Sitios».'
            }}
          </p>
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
  /** Sites returned by the search (the API returns 100 at most, H09). */
  private readonly results = signal<SiteOption[]>([]);
  /** Sites checked so far: they stay visible whatever the search shows. */
  private readonly pinned = signal<SiteOption[]>([]);
  protected readonly query = signal('');
  protected readonly options = computed(() => {
    const pinned = this.pinned();
    const ids = new Set(pinned.map((s) => s.id));
    return [...pinned, ...this.results().filter((s) => !ids.has(s.id))];
  });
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
    forkJoin([linked$, this.search('')]).subscribe({
      next: ([linked, found]) => {
        this.linked.set(linked);
        this.pinned.set(linked);
        this.results.set(found);
        this.selected.set(new Set(linked.map((s) => s.id)));
      },
      error: (p: Problem) => this.error.set(p),
    });
  }

  constructor() {
    toObservable(this.query)
      .pipe(
        skip(1),
        debounceTime(300),
        map((q) => q.trim()),
        distinctUntilChanged(),
        switchMap((q) => this.search(q)),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: (found) => this.results.set(found),
        error: (p: Problem) => this.error.set(p),
      });
  }

  private search(q: string) {
    let params = new HttpParams().set('limit', 100).set('offset', 0);
    if (q) params = params.set('q', q);
    return this.http
      .get<Page<SiteOption>>(`${this.base}/sites`, { params })
      .pipe(map((p) => p.items));
  }

  protected toggle(id: string): void {
    const next = new Set(this.selected());
    if (next.has(id)) next.delete(id);
    else {
      next.add(id);
      const site = this.results().find((s) => s.id === id);
      if (site && !this.pinned().some((s) => s.id === id)) {
        this.pinned.set([...this.pinned(), site]);
      }
    }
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
