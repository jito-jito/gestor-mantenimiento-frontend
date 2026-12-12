import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-acceso-denegado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Sin permiso</h1>
    <p class="muted">
      Tu rol no tiene acceso a esta sección. Usa el menú lateral para ir a las secciones
      disponibles.
    </p>
  `,
})
export class AccesoDenegado {}
