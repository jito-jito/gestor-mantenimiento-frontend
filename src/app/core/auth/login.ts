import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ROLE_LABELS, Role } from '../../shared/models/api';
import { AuthService, homeForRole } from './auth.service';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login">
      <section class="plant">
        <div class="plate">
          <span class="rivet tl" aria-hidden="true"></span
          ><span class="rivet tr" aria-hidden="true"></span>
          <span class="rivet bl" aria-hidden="true"></span
          ><span class="rivet br" aria-hidden="true"></span>
          <h1 class="plate-brand">Gestor de Mantenimiento</h1>
          <dl class="plate-data">
            <div>
              <dt>Servicio</dt>
              <dd>Activos, incidencias y preventivos</dd>
            </div>
            <div>
              <dt>Fabricante</dt>
              <dd>Grupo 17 · Duoc UC</dd>
            </div>
            <div>
              <dt>Modelo</dt>
              <dd>TSY2201</dd>
            </div>
            <div>
              <dt>Año</dt>
              <dd>2026</dd>
            </div>
          </dl>
          <div class="plate-stripe" aria-hidden="true"></div>
        </div>
      </section>

      <section class="access" aria-labelledby="login-title">
        <h2 id="login-title">Ingreso</h2>
        <p class="lead">
          Activos, incidencias y mantenimiento preventivo de la planta, en un solo lugar.
        </p>
        @if (auth.mode === 'entra') {
          <p>Ingresa con tu cuenta de Microsoft de la organización.</p>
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
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      background: var(--color-bg);
    }

    /* Left: the plant floor, with the app as a machine nameplate riveted to it. */
    .plant {
      display: grid;
      place-items: center;
      padding: 48px;
      background-color: var(--color-sidebar);
      background-image:
        linear-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px);
      background-size: 32px 32px;
    }
    .plate {
      position: relative;
      width: min(440px, 100%);
      padding: 36px 40px 0;
      border-radius: 6px;
      background: linear-gradient(160deg, #e6e7e3 0%, #c9cbc6 55%, #b7b9b4 100%);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.7),
        inset 0 -2px 0 rgba(0, 0, 0, 0.15),
        0 18px 40px rgba(0, 0, 0, 0.45);
      color: #2b2e33;
      overflow: hidden;
    }
    .rivet {
      position: absolute;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #f4f4f2, #8d9089 70%);
      box-shadow: 0 1px 1px rgba(0, 0, 0, 0.35);
    }
    .tl {
      top: 12px;
      left: 12px;
    }
    .tr {
      top: 12px;
      right: 12px;
    }
    .bl {
      bottom: 30px;
      left: 12px;
    }
    .br {
      bottom: 30px;
      right: 12px;
    }
    .plate-brand {
      margin: 0 0 24px;
      font-family: var(--font-title);
      font-size: 1.7rem;
      font-weight: 600;
      line-height: 1.15;
      letter-spacing: -0.01em;
      text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
    }
    .plate-data {
      display: grid;
      gap: 10px;
      margin: 0 0 32px;
      font-family: var(--font-mono);
      font-size: 0.86rem;
    }
    .plate-data div {
      display: grid;
      grid-template-columns: 104px 1fr;
      gap: 12px;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(43, 46, 51, 0.22);
    }
    .plate-data dt {
      color: #5a5e63;
    }
    .plate-data dd {
      margin: 0;
    }
    .plate-stripe {
      height: 18px;
      margin: 0 -40px;
      background: repeating-linear-gradient(
        -45deg,
        var(--color-accent) 0 14px,
        var(--color-sidebar) 14px 28px
      );
    }

    /* Right: the access form, quiet and left-aligned. */
    .access {
      align-self: center;
      width: min(420px, 100%);
      margin: 0 auto;
      padding: 48px 32px;
    }
    h2 {
      font-size: 2rem;
      line-height: 1.15;
      margin: 0 0 12px;
    }
    .lead {
      font-size: 1.05rem;
      color: var(--color-text);
      margin: 0 0 24px;
      max-width: 34ch;
    }
    .access > p:not(.lead):not(.warning) {
      color: var(--color-text-muted);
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
      margin-top: 28px;
    }
    .roles button {
      text-align: left;
      padding: 0 20px;
      font-weight: 500;
    }
    .roles button:not(.primary):hover {
      border-color: var(--color-text);
    }

    @media (max-width: 860px) {
      .login {
        grid-template-columns: 1fr;
      }
      .plant {
        padding: 32px 16px;
      }
      .plate {
        padding: 24px 24px 0;
      }
      .plate-brand {
        font-size: 1.35rem;
        margin-bottom: 16px;
      }
      .plate-stripe {
        margin: 0 -24px;
      }
      .access {
        padding: 32px 16px 48px;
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
