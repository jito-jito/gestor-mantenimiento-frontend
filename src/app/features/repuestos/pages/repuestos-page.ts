import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { Problem } from '../../../shared/models/api';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { PAGE_SIZE, SparePartsApi } from '../data-access/spare-parts-api';
import { Pager } from '../../../shared/ui/pager';
import { SparePart } from '../models/spare-part';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

type LoadState = 'loading' | 'ready' | 'error';

/** RF-08: spare parts and supplies with stock and minimum stock. ADMIN manages; TECHNICIAN consults. */
@Component({
  selector: 'app-repuestos-page',
  imports: [ResponsiveTable, ReactiveFormsModule, ProblemAlert, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <h1>Repuestos e insumos</h1>
      @if (canManage()) {
        <button type="button" class="primary" (click)="openForm(null)">Nuevo repuesto</button>
      }
    </header>

    @if (showForm()) {
      <form class="card form-grid" [formGroup]="form" (ngSubmit)="save()" aria-label="Repuesto">
        <label>
          Código
          <input formControlName="partCode" placeholder="REP-0101" class="mono" />
          @if (form.controls.partCode.touched && form.controls.partCode.invalid) {
            <span class="field-error">Usa mayúsculas, números y guiones (hasta 30).</span>
          }
        </label>
        <label>
          Nombre
          <input formControlName="name" placeholder="Filtro de aceite" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <span class="field-error">Ingresa el nombre.</span>
          }
        </label>
        <label>Unidad <input formControlName="unit" placeholder="unidad, litro, metro" /></label>
        <label>
          Stock
          <input type="number" min="0" formControlName="stock" />
        </label>
        <label>
          Stock mínimo
          <input type="number" min="0" formControlName="minStock" />
        </label>
        @if (
          (form.controls.stock.touched || form.controls.minStock.touched) &&
          (form.controls.stock.invalid || form.controls.minStock.invalid)
        ) {
          <span class="field-error">Stock y mínimo deben ser enteros entre 0 y 1.000.000.</span>
        }
        <app-problem-alert [problem]="formError()" />
        <div class="actions">
          <button type="button" (click)="showForm.set(false)">Cancelar</button>
          <button type="submit" class="primary" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : editing() ? 'Guardar cambios' : 'Crear repuesto' }}
          </button>
        </div>
      </form>
    }

    <form class="toolbar" (submit)="$event.preventDefault(); load()" role="search">
      <label class="sr-only" for="part-search">Buscar repuestos</label>
      <input id="part-search" [formControl]="search" placeholder="Buscar por código o nombre" />
      <label class="check">
        <input type="checkbox" [formControl]="lowOnly" (change)="load()" /> Solo bajo el mínimo
      </label>
      <button type="submit">Buscar</button>
    </form>

    @switch (state()) {
      @case ('loading') {
        <p class="muted" aria-live="polite">Cargando repuestos…</p>
      }
      @case ('error') {
        <app-problem-alert [problem]="loadError()" />
        <button type="button" (click)="load()">Reintentar</button>
      }
      @case ('ready') {
        <p class="muted">
          {{ total() }} repuesto(s){{ lowCount() ? ', ' + lowCount() + ' bajo el mínimo' : '' }}
        </p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Nombre</th>
                <th scope="col">Stock</th>
                <th scope="col">Mínimo</th>
                <th scope="col">Estado</th>
                @if (canManage()) {
                  <th scope="col"><span class="sr-only">Acciones</span></th>
                }
              </tr>
            </thead>
            <tbody>
              @for (part of parts(); track part.id) {
                <tr>
                  <td class="mono">{{ part.partCode }}</td>
                  <td>{{ part.name }}</td>
                  <td>{{ part.stock }} {{ part.unit }}</td>
                  <td>{{ part.minStock }}</td>
                  <td>
                    @if (part.stock <= part.minStock) {
                      <span class="chip" data-low="true">Bajo el mínimo</span>
                    } @else {
                      <span class="chip">Disponible</span>
                    }
                  </td>
                  @if (canManage()) {
                    <td>
                      <button type="button" class="link" (click)="openForm(part)">Editar</button>
                      <button type="button" class="link" (click)="startDeactivate(part)">
                        Dar de baja
                      </button>
                    </td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="canManage() ? 6 : 5" class="muted">
                    No hay repuestos para mostrar.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [offset]="offset()" [limit]="pageSize" [total]="total()" (page)="load($event)" />
      }
    }

    @if (deactivating(); as part) {
      <section class="card" aria-labelledby="part-deactivate-title">
        <h2 id="part-deactivate-title">Dar de baja {{ part.partCode }}</h2>
        <label>
          Motivo
          <input [formControl]="reason" placeholder="Repuesto descontinuado…" />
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
export class RepuestosPage {
  private readonly api = inject(SparePartsApi);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly canManage = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly state = signal<LoadState>('loading');
  protected readonly parts = signal<SparePart[]>([]);
  protected readonly total = signal(0);
  protected readonly lowCount = computed(
    () => this.parts().filter((p) => p.stock <= p.minStock).length,
  );
  protected readonly loadError = signal<Problem | null>(null);
  protected readonly formError = signal<Problem | null>(null);
  protected readonly saving = signal(false);
  protected readonly showForm = signal(false);
  protected readonly editing = signal<SparePart | null>(null);
  protected readonly deactivating = signal<SparePart | null>(null);

  protected readonly search = this.fb.control('');
  protected readonly lowOnly = this.fb.control(false);
  private readonly qty = [Validators.required, Validators.min(0), Validators.max(1_000_000)];
  protected readonly form = this.fb.group({
    partCode: ['', [Validators.required, Validators.pattern(/^[A-Z0-9][A-Z0-9-]{0,29}$/)]],
    name: ['', [Validators.required, Validators.maxLength(120)]],
    unit: ['unidad', [Validators.required, Validators.maxLength(20)]],
    stock: [0, this.qty],
    minStock: [0, this.qty],
  });
  protected readonly reason = this.fb.control('', [Validators.required, Validators.minLength(5)]);

  constructor() {
    this.load();
  }

  protected readonly pageSize = PAGE_SIZE;
  protected readonly offset = signal(0);

  protected load(offset = 0): void {
    this.state.set('loading');
    this.api.list(this.search.value.trim() || undefined, this.lowOnly.value, offset).subscribe({
      next: (page) => {
        this.parts.set(page.items);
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

  protected openForm(part: SparePart | null): void {
    this.editing.set(part);
    this.formError.set(null);
    this.form.reset({
      partCode: part?.partCode ?? '',
      name: part?.name ?? '',
      unit: part?.unit ?? 'unidad',
      stock: part?.stock ?? 0,
      minStock: part?.minStock ?? 0,
    });
    if (part) this.form.controls.partCode.disable();
    else this.form.controls.partCode.enable();
    this.showForm.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body = {
      name: v.name.trim(),
      unit: v.unit.trim(),
      stock: Math.trunc(v.stock),
      minStock: Math.trunc(v.minStock),
    };
    const part = this.editing();
    const request = part
      ? this.api.update(part.id, { ...body, version: part.version })
      : this.api.create({ ...body, partCode: v.partCode.trim() });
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
        if (p.status === 409 && part) this.load();
      },
    });
  }

  protected startDeactivate(part: SparePart): void {
    this.reason.reset('');
    this.deactivating.set(part);
  }

  protected confirmDeactivate(): void {
    const part = this.deactivating();
    if (!part || this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }
    this.api.deactivate(part.id, this.reason.value.trim()).subscribe({
      next: () => {
        this.deactivating.set(null);
        this.load();
      },
      error: (p: Problem) => this.loadError.set(p),
    });
  }
}
