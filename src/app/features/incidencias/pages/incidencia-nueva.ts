import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, map, startWith, switchMap } from 'rxjs';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Problem } from '../../../shared/models/api';
import { PRIORITY_LABELS } from '../../../shared/models/labels';
import { ProblemAlert } from '../../../shared/ui/problem-alert';
import { TicketsApi } from '../data-access/tickets-api';
import { Option, TicketPriority } from '../models/ticket';

/** RF-02: report an incident on an active asset. Urgent and emergency ones notify the admins. */
@Component({
  selector: 'app-incidencia-nueva',
  imports: [ReactiveFormsModule, RouterLink, ProblemAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="back" routerLink="/incidencias">← Incidencias</a>
    <h1>Reportar incidencia</h1>
    <form
      class="card form-grid"
      [formGroup]="form"
      (ngSubmit)="save()"
      aria-label="Nueva incidencia"
    >
      <label>
        Buscar activo
        <input type="search" [formControl]="assetSearch" placeholder="Código o nombre del activo" />
      </label>
      <label>
        Activo
        <select formControlName="assetId">
          <option value="" disabled>Selecciona el activo</option>
          @for (a of assets(); track a.id) {
            <option [value]="a.id">{{ a.label }}</option>
          }
        </select>
        @if (form.controls.assetId.touched && form.controls.assetId.invalid) {
          <span class="field-error">Selecciona el activo afectado.</span>
        }
      </label>
      <label>
        Prioridad
        <select formControlName="priority">
          @for (p of priorities; track p) {
            <option [value]="p">{{ priorityLabels[p] }}</option>
          }
        </select>
      </label>
      <label class="wide">
        Título
        <input formControlName="title" placeholder="Fuga de aceite en el compresor" />
        @if (form.controls.title.touched && form.controls.title.invalid) {
          <span class="field-error">Ingresa un título de 3 a 150 caracteres.</span>
        }
      </label>
      <label class="wide">
        Descripción
        <textarea
          formControlName="description"
          rows="5"
          placeholder="Qué se observa, desde cuándo, riesgos…"
        ></textarea>
        @if (form.controls.description.touched && form.controls.description.invalid) {
          <span class="field-error">Describe la falla (al menos 3 caracteres).</span>
        }
      </label>
      @if (form.controls.priority.value !== 'NORMAL') {
        <p class="muted wide">Se avisará por correo a los administradores de planta.</p>
      }
      <app-problem-alert [problem]="error()" />
      <div class="actions">
        <button type="submit" class="primary" [disabled]="saving()">
          {{ saving() ? 'Enviando…' : 'Reportar' }}
        </button>
      </div>
    </form>
  `,
})
export class IncidenciaNueva {
  private readonly api = inject(TicketsApi);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly priorities = Object.keys(PRIORITY_LABELS) as TicketPriority[];
  protected readonly assets = signal<Option[]>([]);
  protected readonly saving = signal(false);
  protected readonly error = signal<Problem | null>(null);
  protected readonly assetSearch = this.fb.control('');
  protected readonly form = this.fb.group({
    assetId: ['', Validators.required],
    priority: this.fb.control<TicketPriority>('NORMAL'),
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
    description: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(4000)]],
  });

  constructor() {
    // DEF-09: the picker shows 100 assets at most, so the search box narrows it on the API.
    this.assetSearch.valueChanges
      .pipe(
        startWith(''),
        debounceTime(300),
        map((q) => q.trim()),
        distinctUntilChanged(),
        switchMap((q) => this.api.assetOptions(q || undefined)),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: (a) => this.assets.set(a),
        error: (p: Problem) => this.error.set(p),
      });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.api.create({ ...v, title: v.title.trim(), description: v.description.trim() }).subscribe({
      next: (t) => void this.router.navigate(['/incidencias', t.id]),
      error: (p: Problem) => {
        this.saving.set(false);
        this.error.set(p);
      },
    });
  }
}
