import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ROLE_LABELS, Role } from '../../shared/models/api';
import { AuthService, homeForRole } from './auth.service';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login">
      <section class="brand">
        <div class="brand-body">
          <h1>Gestor de Mantenimiento</h1>
          <p>
            Activos, incidencias y mantenimiento preventivo de la planta, con el historial de cada
            cambio.
          </p>
        </div>
        <p class="brand-foot">Grupo 17 · Duoc UC</p>
      </section>

      <section class="access" aria-labelledby="login-title">
        <div class="panel">
          <h2 id="login-title">Iniciar sesión</h2>
          @if (auth.mode === 'entra') {
            <p class="hint">Usa tu cuenta de Microsoft de la organización.</p>
            @if (auth.accountWithoutRole; as account) {
              <p class="warning" role="alert">
                La cuenta {{ account }} no tiene un rol asignado en esta aplicación. Pide a un
                administrador que te asigne Administrador de planta, Técnico o Auditor.
              </p>
            }
            <div class="roles">
              <button type="button" class="primary" (click)="signIn()">
                Iniciar sesión con Microsoft
              </button>
            </div>
          } @else {
            <p class="hint">
              Ingreso de demostración: los servicios confían en el rol elegido. No usar con datos
              reales.
            </p>
            <div class="roles">
              @for (role of roles; track role) {
                <button type="button" (click)="enter(role)">Entrar como {{ labels[role] }}</button>
              }
            </div>
          }
        </div>
      </section>
    </main>
  `,
  styles: `
    .login {
      min-height: 100vh;
      display: grid;
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      background: var(--color-bg);
    }

    /* Left: the brand, plain and dark like the app's side menu. */
    .brand {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 56px 56px 40px;
      background: var(--color-sidebar);
      color: #fff;
      border-right: 4px solid var(--color-accent);
    }
    .brand-body {
      margin-top: auto;
      margin-bottom: auto;
      max-width: 30ch;
    }
    h1 {
      font-size: 2.4rem;
      line-height: 1.1;
      letter-spacing: -0.02em;
      margin: 0 0 20px;
    }
    .brand-body p {
      margin: 0;
      font-size: 1.05rem;
      line-height: 1.6;
      color: #c9ccd1;
    }
    .brand-foot {
      margin: 0;
      font-size: 0.85rem;
      color: #8c9097;
    }

    /* Right: the sign-in panel. */
    .access {
      display: grid;
      place-items: center;
      padding: 48px 32px;
    }
    .panel {
      width: min(400px, 100%);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 10px;
      padding: 40px 36px;
      box-shadow: 0 1px 2px rgba(23, 25, 28, 0.05);
    }
    h2 {
      font-size: 1.5rem;
      margin: 0 0 8px;
    }
    .hint {
      margin: 0;
      color: var(--color-text-muted);
    }
    .warning {
      color: #8a3b00;
      background: #fff1df;
      border-radius: 8px;
      padding: 12px;
      margin: 20px 0 0;
    }
    .roles {
      display: grid;
      gap: 12px;
      margin-top: 28px;
    }
    .roles button {
      width: 100%;
      font-weight: 500;
    }

    @media (max-width: 860px) {
      .login {
        grid-template-columns: 1fr;
      }
      .brand {
        padding: 32px 20px 24px;
        border-right: 0;
        border-bottom: 4px solid var(--color-accent);
      }
      .brand-body {
        margin: 0;
      }
      h1 {
        font-size: 1.7rem;
        margin-bottom: 12px;
      }
      .brand-foot {
        margin-top: 20px;
      }
      .access {
        padding: 24px 16px 40px;
      }
      .panel {
        padding: 28px 20px;
      }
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
