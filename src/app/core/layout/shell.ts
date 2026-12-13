import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ROLE_LABELS } from '../../shared/models/api';
import { NAV_ITEMS } from './nav-items';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell">
      <nav class="sidebar" [class.open]="menuOpen()" aria-label="Menú principal">
        <div class="bar">
          <p class="brand">Gestor de Mantenimiento</p>
          <button
            type="button"
            class="menu-toggle"
            aria-controls="main-menu"
            [attr.aria-expanded]="menuOpen()"
            (click)="menuOpen.set(!menuOpen())"
          >
            {{ menuOpen() ? 'Cerrar' : 'Menú' }}
          </button>
        </div>
        <ul id="main-menu">
          @for (item of items(); track item.path) {
            <li>
              <a [routerLink]="item.path" routerLinkActive="active" ariaCurrentWhenActive="page">{{
                item.label
              }}</a>
            </li>
          }
        </ul>
      </nav>
      <div class="main">
        <header class="topbar">
          @if (auth.user(); as user) {
            <span class="who">{{ user.displayName }} · {{ roleLabel() }}</span>
            <button type="button" class="link" (click)="signOut()">Cerrar sesión</button>
          }
        </header>
        <main class="content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: `
    .shell {
      display: grid;
      grid-template-columns: 240px 1fr;
      min-height: 100vh;
    }
    .sidebar {
      background: var(--color-sidebar);
      color: #fff;
      padding: 20px 12px;
    }
    .brand {
      font-family: var(--font-title);
      font-weight: 600;
      margin: 0 8px 20px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    a {
      display: block;
      color: #d6d8dc;
      text-decoration: none;
      padding: 12px;
      border-radius: 6px;
      min-height: 44px;
      box-sizing: border-box;
    }
    a:hover,
    a:focus-visible {
      background: #2a2d31;
      color: #fff;
    }
    a.active {
      background: var(--color-accent);
      color: #fff;
    }
    .main {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .topbar {
      display: flex;
      justify-content: flex-end;
      gap: 16px;
      align-items: center;
      padding: 12px 40px;
      background: var(--color-surface);
      border-bottom: 1px solid var(--color-border);
    }
    .content {
      padding: 32px 40px 48px;
      width: 100%;
      max-width: 1440px;
    }
    .menu-toggle {
      display: none;
    }
    /* Phones: the side menu becomes a top bar whose list opens with «Menú». */
    @media (max-width: 720px) {
      .shell {
        grid-template-columns: 1fr;
        /* The bar keeps its height on short pages; the page takes the rest. */
        grid-template-rows: auto 1fr;
      }
      .sidebar {
        position: sticky;
        top: 0;
        z-index: 20;
        padding: 0 16px;
      }
      .bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-height: 56px;
      }
      .brand {
        margin: 0;
      }
      .menu-toggle {
        display: inline-flex;
        align-items: center;
        background: transparent;
        border-color: #3a3e44;
        color: #fff;
      }
      ul {
        display: none;
        padding: 4px 0 16px;
        max-height: calc(100vh - 56px);
        overflow-y: auto;
      }
      .sidebar.open ul {
        display: block;
      }
      .topbar {
        justify-content: space-between;
        padding: 8px 16px;
        font-size: 0.85rem;
      }
      .who {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }
      .topbar .link {
        flex: none;
      }
      .content {
        padding: 20px 16px 32px;
      }
    }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  /** Phones only: whether the menu list is open below the top bar. */
  protected readonly menuOpen = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  protected readonly items = computed(() => {
    const role = this.auth.role();
    return role ? NAV_ITEMS.filter((item) => item.roles.includes(role)) : [];
  });

  protected readonly roleLabel = computed(() => {
    const role = this.auth.role();
    return role ? ROLE_LABELS[role] : '';
  });

  protected signOut(): void {
    this.auth.signOut();
    void this.router.navigate(['/login']);
  }
}
