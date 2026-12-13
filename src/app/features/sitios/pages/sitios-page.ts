import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { Problem } from '../../../shared/models/api';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { PAGE_SIZE, SitesApi } from '../data-access/sites-api';
import { Pager } from '../../../shared/ui/pager';
import { Site, SiteAsset } from '../models/site';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

type LoadState = 'loading' | 'ready' | 'error';

/** RF-10: sites catalog. ADMIN manages; TECHNICIAN consults. */
@Component({
  selector: 'app-sitios-page',
  imports: [ResponsiveTable, ReactiveFormsModule, ProblemAlert, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <h1>Sitios</h1>
      @if (canManage()) {
        <button type="button" class="primary" (click)="openForm(null)">Nuevo sitio</button>
      }
    </header>

    @if (showForm()) {
      <form class="card form-grid" [formGroup]="form" (ngSubmit)="save()" aria-label="Sitio">
        <label>
          Código
          <input formControlName="siteCode" placeholder="PL-SANTIAGO" class="mono" />
          @if (form.controls.siteCode.touched && form.controls.siteCode.invalid) {
            <span class="field-error">Usa mayúsculas, números y guiones (hasta 30).</span>
          }
        </label>
        <label>
          Nombre
          <input formControlName="name" placeholder="Planta Santiago" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <span class="field-error">Ingresa el nombre del sitio.</span>
          }
        </label>
        <label>
          Dirección
          <input formControlName="address" placeholder="Av. Industrial 1200, Quilicura" />
        </label>
        <app-problem-alert [problem]="formError()" />
        <div class="actions">
          <button type="button" (click)="showForm.set(false)">Cancelar</button>
          <button type="submit" class="primary" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : editing() ? 'Guardar cambios' : 'Crear sitio' }}
          </button>
        </div>
      </form>
    }

    <form class="toolbar" (submit)="$event.preventDefault(); load()" role="search">
      <label class="sr-only" for="site-search">Buscar sitios</label>
      <input id="site-search" [formControl]="search" placeholder="Buscar por código o nombre" />
      <button type="submit">Buscar</button>
    </form>

    @switch (state()) {
      @case ('loading') {
        <p class="muted" aria-live="polite">Cargando sitios…</p>
      }
      @case ('error') {
        <app-problem-alert [problem]="loadError()" />
        <button type="button" (click)="load()">Reintentar</button>
      }
      @case ('ready') {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Nombre</th>
                <th scope="col">Dirección</th>
                <th scope="col">Activos</th>
                @if (canManage()) {
                  <th scope="col"><span class="sr-only">Acciones</span></th>
                }
              </tr>
            </thead>
            <tbody>
              @for (site of sites(); track site.id) {
                <tr>
                  <td class="mono">{{ site.siteCode }}</td>
                  <td>{{ site.name }}</td>
                  <td>{{ site.address || '—' }}</td>
                  <td>
                    <button
                      type="button"
                      class="link"
                      [attr.aria-expanded]="expanded() === site.id"
                      (click)="toggleAssets(site)"
                    >
                      {{ expanded() === site.id ? 'Ocultar' : 'Ver activos' }}
                    </button>
                  </td>
                  @if (canManage()) {
                    <td>
                      <button type="button" class="link" (click)="openForm(site)">Editar</button>
                      <button type="button" class="link" (click)="startDeactivate(site)">
                        Dar de baja
                      </button>
                    </td>
                  }
                </tr>
                @if (expanded() === site.id) {
                  <tr>
                    <td [attr.colspan]="canManage() ? 5 : 4">
                      @for (a of siteAssets(); track a.id) {
                        <span class="chip"
                          ><span class="mono">{{ a.assetCode }}</span> {{ a.name }}</span
                        >
                      } @empty {
                        <span class="muted">Este sitio no tiene activos vinculados.</span>
                      }
                    </td>
                  </tr>
                }
              } @empty {
                <tr>
                  <td [attr.colspan]="canManage() ? 5 : 4" class="muted">
                    No hay sitios registrados.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [offset]="offset()" [limit]="pageSize" [total]="total()" (page)="load($event)" />
      }
    }

    @if (deactivating(); as site) {
      <section class="card" aria-labelledby="site-deactivate-title">
        <h2 id="site-deactivate-title">Dar de baja {{ site.siteCode }}</h2>
        <p class="muted">
          El sitio deja de ofrecerse para nuevos vínculos. Su historial se conserva.
        </p>
        <label>
          Motivo
          <input [formControl]="reason" placeholder="Planta cerrada por…" />
          @if (reason.touched && reason.invalid) {
            <span class="field-error">Indica un motivo de al menos 5 caracteres.</span>
          }
        </label>
        <div class="actions">
          <button type="button" (click)="deactivating.set(null)">Volver</button>
          <button type="button" class="primary" (click)="confirmDeactivate()">
            Confirmar baja
          </button>
        </div>
      </section>
    }
  `,
})
export class SitiosPage {
  private readonly api = inject(SitesApi);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly canManage = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly state = signal<LoadState>('loading');
  protected readonly sites = signal<Site[]>([]);
  protected readonly loadError = signal<Problem | null>(null);
  protected readonly formError = signal<Problem | null>(null);
  protected readonly saving = signal(false);
  protected readonly showForm = signal(false);
  protected readonly editing = signal<Site | null>(null);
  protected readonly deactivating = signal<Site | null>(null);
  protected readonly expanded = signal<string | null>(null);
  protected readonly siteAssets = signal<SiteAsset[]>([]);

  protected readonly search = this.fb.control('');
  protected readonly form = this.fb.group({
    siteCode: ['', [Validators.required, Validators.pattern(/^[A-Z0-9][A-Z0-9-]{0,29}$/)]],
    name: ['', [Validators.required, Validators.maxLength(120)]],
    address: ['', Validators.maxLength(200)],
  });
  protected readonly reason = this.fb.control('', [Validators.required, Validators.minLength(5)]);

  constructor() {
    this.load();
  }

  protected readonly pageSize = PAGE_SIZE;
  protected readonly offset = signal(0);
  protected readonly total = signal(0);

  protected load(offset = 0): void {
    this.state.set('loading');
    this.api.list(this.search.value.trim() || undefined, false, offset).subscribe({
      next: (page) => {
        this.sites.set(page.items);
        this.offset.set(page.offset);
        this.total.set(page.total);
        this.state.set('ready');
      },
      error: (p: Problem) => {
        this.loadError.set(p);
        this.state.set('error');
      },
    });
  }

  protected openForm(site: Site | null): void {
    this.editing.set(site);
    this.formError.set(null);
    this.form.reset({
      siteCode: site?.siteCode ?? '',
      name: site?.name ?? '',
      address: site?.address ?? '',
    });
    if (site) this.form.controls.siteCode.disable();
    else this.form.controls.siteCode.enable();
    this.showForm.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { siteCode, name, address } = this.form.getRawValue();
    const site = this.editing();
    const request = site
      ? this.api.update(site.id, {
          name: name.trim(),
          address: address.trim(),
          version: site.version,
        })
      : this.api.create({
          siteCode: siteCode.trim(),
          name: name.trim(),
          address: address.trim() || undefined,
        });
    this.saving.set(true);
    this.formError.set(null);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.showForm.set(false);
        this.load();
      },
      error: (p: Problem) => {
        this.saving.set(false);
        this.formError.set(p);
        if (p.status === 409 && site) this.load();
      },
    });
  }

  /** DEF-08 / CP-58: each site lists the assets installed there. */
  protected toggleAssets(site: Site): void {
    if (this.expanded() === site.id) {
      this.expanded.set(null);
      return;
    }
    this.siteAssets.set([]);
    this.expanded.set(site.id);
    this.api.assets(site.id).subscribe({
      next: (a) => this.siteAssets.set(a),
      error: (p: Problem) => this.loadError.set(p),
    });
  }

  protected startDeactivate(site: Site): void {
    this.reason.reset('');
    this.deactivating.set(site);
  }

  protected confirmDeactivate(): void {
    const site = this.deactivating();
    if (!site || this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }
    this.api.deactivate(site.id, this.reason.value.trim()).subscribe({
      next: () => {
        this.deactivating.set(null);
        this.load();
      },
      error: (p: Problem) => this.loadError.set(p),
    });
  }
}
