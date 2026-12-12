import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Placeholder for screens of the navigation map that are not built yet. */
@Component({
  selector: 'app-en-construccion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>{{ title }}</h1>
    <p class="muted">
      Pantalla en desarrollo{{ rf ? ' (' + rf + ')' : '' }}. Está planificada en el plan de trabajo
      y aún no está disponible en este avance.
    </p>
  `,
})
export class EnConstruccion {
  private readonly data = inject(ActivatedRoute).snapshot.data;
  protected readonly title = (this.data['title'] as string | undefined) ?? 'En construcción';
  protected readonly rf = this.data['rf'] as string | undefined;
}
