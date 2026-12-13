import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Problem, ROLE_LABELS, Role } from '../../../shared/models/api';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { dateTimeCl } from '../../../shared/utils/format';
import { PAGE_SIZE, UsersApi } from '../data-access/users-api';
import { Pager } from '../../../shared/ui/pager';
import { CreatedUser, PlatformUser } from '../models/user';
import { ResponsiveTable } from '../../../shared/ui/responsive-table';

type LoadState = 'loading' | 'ready' | 'error';

/**
 * RF-06: users of the platform (ADMIN). Sign-in is with Entra ID; this record holds the role used
 * for assignment and notices. Users who sign in for the first time are registered automatically.
 * With the directory integration on, creating a user invites the e-mail to Entra ID with its role,
 * and changing the role moves it there too.
 */
@Component({
  selector: 'app-usuarios-page',
  imports: [ResponsiveTable, ReactiveFormsModule, ProblemAlert, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <h1>Usuarios</h1>
      <button type="button" class="primary" (click)="openForm(null)">Nuevo usuario</button>
    </header>
    <p class="muted">
      El ingreso es con Microsoft Entra ID. Al crear un usuario se le envía una invitación a su
      correo con el rol elegido; al aceptarla puede ingresar. Los cambios de rol aplican la próxima
      vez que la persona inicia sesión.
    </p>
    @if (notice()) {
      <p class="card" role="status">{{ notice() }}</p>
    }

    @if (showForm()) {
      <form class="card form-grid" [formGroup]="form" (ngSubmit)="save()" aria-label="Usuario">
        <label>
          Correo
          <input type="email" formControlName="email" placeholder="nombre@empresa.cl" />
          @if (form.controls.email.touched && form.controls.email.invalid) {
            <span class="field-error">Ingresa un correo válido.</span>
          }
        </label>
        <label>
          Nombre
          <input formControlName="displayName" placeholder="María Pérez" />
          @if (form.controls.displayName.touched && form.controls.displayName.invalid) {
            <span class="field-error">Ingresa el nombre.</span>
          }
        </label>
        <label>
          Rol
          <select formControlName="role">
            @for (r of roles; track r) {
              <option [value]="r">{{ roleLabels[r] }}</option>
            }
          </select>
        </label>
        <app-problem-alert [problem]="formError()" />
        <div class="actions">
          <button type="button" (click)="showForm.set(false)">Cancelar</button>
          <button type="submit" class="primary" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : editing() ? 'Guardar cambios' : 'Crear usuario' }}
          </button>
        </div>
      </form>
    }

    <form class="toolbar" (submit)="$event.preventDefault(); load()" role="search">
      <label class="sr-only" for="user-search">Buscar usuarios</label>
      <input id="user-search" [formControl]="search" placeholder="Buscar por nombre o correo" />
      <label class="sr-only" for="user-role">Rol</label>
      <select id="user-role" [formControl]="roleFilter" (change)="load()">
        <option value="">Todos los roles</option>
        @for (r of roles; track r) {
          <option [value]="r">{{ roleLabels[r] }}</option>
        }
      </select>
      <button type="submit">Buscar</button>
    </form>

    @switch (state()) {
      @case ('loading') {
        <p class="muted" aria-live="polite">Cargando usuarios…</p>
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
                <th scope="col">Nombre</th>
                <th scope="col">Correo</th>
                <th scope="col">Rol</th>
                <th scope="col">Cuenta Entra</th>
                <th scope="col">Alta</th>
                <th scope="col"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (u of users(); track u.id) {
                <tr>
                  <td>{{ u.displayName }}</td>
                  <td>{{ u.email }}</td>
                  <td>{{ roleLabels[u.role] }}</td>
                  <td>{{ u.entraOid ? 'Vinculada' : 'Pendiente de primer ingreso' }}</td>
                  <td class="nowrap">{{ fmt(u.createdAt) }}</td>
                  <td>
                    <button type="button" class="link" (click)="openForm(u)">Editar</button>
                    <button type="button" class="link" (click)="startDeactivate(u)">
                      Dar de baja
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="muted">No hay usuarios para mostrar.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [offset]="offset()" [limit]="pageSize" [total]="total()" (page)="load($event)" />
      }
    }

    @if (deactivating(); as u) {
      <section class="card" aria-labelledby="user-deactivate-title">
        <h2 id="user-deactivate-title">Dar de baja a {{ u.displayName }}</h2>
        <p class="muted">
          Deja de aparecer para asignar trabajo. Sus registros e historial se conservan. El acceso
          se revoca quitando su rol en Entra ID.
        </p>
        <label>
          Motivo
          <input [formControl]="reason" placeholder="Dejó la empresa…" />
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
export class UsuariosPage {
  private readonly api = inject(UsersApi);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roles = Object.keys(ROLE_LABELS) as Role[];
  protected readonly fmt = dateTimeCl;
  protected readonly state = signal<LoadState>('loading');
  protected readonly users = signal<PlatformUser[]>([]);
  protected readonly loadError = signal<Problem | null>(null);
  protected readonly formError = signal<Problem | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly showForm = signal(false);
  protected readonly editing = signal<PlatformUser | null>(null);
  protected readonly deactivating = signal<PlatformUser | null>(null);

  protected readonly search = this.fb.control('');
  protected readonly roleFilter = this.fb.control<Role | ''>('');
  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    displayName: ['', [Validators.required, Validators.maxLength(120)]],
    role: this.fb.control<Role>('TECHNICIAN'),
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
    this.api
      .list(
        this.search.value.trim() || undefined,
        this.roleFilter.value || undefined,
        false,
        offset,
      )
      .subscribe({
        next: (page) => {
          this.users.set(page.items);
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

  protected openForm(user: PlatformUser | null): void {
    this.editing.set(user);
    this.formError.set(null);
    this.notice.set(null);
    this.form.reset({
      email: user?.email ?? '',
      displayName: user?.displayName ?? '',
      role: user?.role ?? 'TECHNICIAN',
    });
    if (user) this.form.controls.email.disable();
    else this.form.controls.email.enable();
    this.showForm.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const user = this.editing();
    const request = user
      ? this.api.update(user.id, {
          displayName: v.displayName.trim(),
          role: v.role,
          version: user.version,
        })
      : this.api.create({ email: v.email.trim(), displayName: v.displayName.trim(), role: v.role });
    this.saving.set(true);
    this.formError.set(null);
    request.subscribe({
      next: (saved: CreatedUser) => {
        this.saving.set(false);
        this.showForm.set(false);
        this.notice.set(this.savedMessage(saved, user));
        this.load();
      },
      error: (p: Problem) => {
        this.saving.set(false);
        this.formError.set(p);
        if (p.status === 409 && user) this.load();
      },
    });
  }

  protected startDeactivate(user: PlatformUser): void {
    this.reason.reset('');
    this.deactivating.set(user);
  }

  protected confirmDeactivate(): void {
    const user = this.deactivating();
    if (!user || this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }
    this.api.deactivate(user.id, this.reason.value.trim()).subscribe({
      next: () => {
        this.deactivating.set(null);
        this.load();
      },
      error: (p: Problem) => this.loadError.set(p),
    });
  }

  private savedMessage(saved: CreatedUser, before: PlatformUser | null): string {
    const role = this.roleLabels[saved.role];
    if (before) {
      return before.role === saved.role
        ? `Se guardaron los cambios de ${saved.displayName}.`
        : `${saved.displayName} ahora es ${role}. El cambio aplica la próxima vez que inicie sesión.`;
    }
    switch (saved.directory) {
      case 'invited':
        return `Se envió una invitación a ${saved.email}. Al aceptarla podrá ingresar como ${role}.`;
      case 'existing':
        return `${saved.email} ya tenía cuenta en Entra ID: se le asignó el rol ${role}.`;
      default:
        return `Usuario registrado. Podrá ingresar cuando tenga cuenta y rol asignado en Entra ID.`;
    }
  }
}
