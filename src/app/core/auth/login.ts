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
        @if (auth.mode === 'entra') {
          <p>Ingresa con tu cuenta de Microsoft de la organización.</p>
          @if (auth.accountWithoutRole; as account) {
            <p class="warning" role="alert">
              La cuenta {{ account }} no tiene un rol asignado en esta aplicación. Pide a un
              administrador que te asigne Administrador de planta, Técnico o Auditor.
            </p>
          }
          <div class="roles">
            <button type="button" (click)="signIn()">Iniciar sesión con Microsoft</button>
          </div>
        } @else {
          <p>
            Ingreso de demostración: los servicios confían en el rol elegido. No usar con datos
            reales.
          </p>
          <div class="roles">
            @for (role of roles; track role) {
              <button type="button" (click)="enter(role)">Entrar como {{ labels[role] }}</button>
            }
          </div>
        }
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
    .warning {
      color: #8a3b00;
      background: #fff1df;
      border-radius: 8px;
      padding: 12px;
    }
    .roles {
      display: grid;
      gap: 12px;
      margin-top: 24px;
    }
  `,
})
export class Login {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly roles: Role[] = ['ADMIN', 'TECHNICIAN', 'AUDITOR'];
  protected readonly labels = ROLE_LABELS;

  constructor() {
    // Back from Microsoft with a session (e.g. a bookmarked /login): go to the role's home.
    const role = this.auth.role();
    if (role) {
      void this.router.navigateByUrl(homeForRole(role));
    }
  }

  protected signIn(): void {
    void this.auth.signIn();
  }

  protected enter(role: Role): void {
    this.auth.signInAs(role);
    void this.router.navigateByUrl(homeForRole(role));
  }
}
