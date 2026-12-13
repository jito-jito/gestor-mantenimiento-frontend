import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/**
 * «Anterior / Siguiente» for a list paged by the API (`Page<T>`: limit ≤ 100). Hidden while
 * everything fits in one page, so short lists look as before (H09).
 */
@Component({
  selector: 'app-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (total() > limit()) {
      <nav class="actions pager" aria-label="Páginas">
        <span class="muted">{{ first() }}–{{ last() }} de {{ total() }}</span>
        <button type="button" [disabled]="offset() === 0" (click)="go(offset() - limit())">
          Anterior
        </button>
        <button
          type="button"
          [disabled]="offset() + limit() >= total()"
          (click)="go(offset() + limit())"
        >
          Siguiente
        </button>
      </nav>
    }
  `,
  styles: `
    .pager {
      align-items: center;
      margin-top: 12px;
    }
  `,
})
export class Pager {
  readonly offset = input.required<number>();
  readonly limit = input.required<number>();
  readonly total = input.required<number>();
  /** The offset of the page to show. */
  readonly page = output<number>();

  protected readonly first = computed(() => (this.total() ? this.offset() + 1 : 0));
  protected readonly last = computed(() => Math.min(this.offset() + this.limit(), this.total()));

  protected go(offset: number): void {
    this.page.emit(Math.max(0, offset));
  }
}
