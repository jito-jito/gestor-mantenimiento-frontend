import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ROLE_LABELS, Role } from '../../shared/models/api';
import { AuthService, homeForRole } from './auth.service';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login">
      <section class="card" aria-labelledby="login-title">
        <h1 id="login-title">Gestor de Mantenimiento</h1>
        <p>
          Ingreso de demostración. El inicio de sesión con Microsoft Entra ID se habilita cuando el
          tenant esté configurado.
        </p>
        <div class="roles">
          @for (role of roles; track role) {
            <button type="button" (click)="enter(role)">Entrar como {{ labels[role] }}</button>
          }
        </div>
      </section>
    </main>
  `,
  styles: `
    .login {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 16px;
    }
    .card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
      padding: 32px;
      max-width: 420px;
    }
    .roles {
      display: grid;
      gap: 12px;
      margin-top: 24px;
    }
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly roles: Role[] = ['ADMIN', 'TECHNICIAN', 'AUDITOR'];
  protected readonly labels = ROLE_LABELS;

  protected enter(role: Role): void {
    this.auth.signInAs(role);
    void this.router.navigateByUrl(homeForRole(role));
  }
}
