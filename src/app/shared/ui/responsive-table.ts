import { AfterViewInit, Directive, ElementRef, OnDestroy, inject } from '@angular/core';

/**
 * Lets a data table become a list of cards on phones (styles.css, `table[data-stack]`): each cell
 * gets its column name in `data-label`, shown before the value when the header row is hidden.
 * Column names come from the table's own `th`; a header with only screen-reader text (actions)
 * leaves the label empty. Rows added later (paging, filters) are labelled as they appear.
 */
@Directive({ selector: 'table' })
export class ResponsiveTable implements AfterViewInit, OnDestroy {
  private readonly table = inject<ElementRef<HTMLTableElement>>(ElementRef).nativeElement;
  private observer?: MutationObserver;

  ngAfterViewInit(): void {
    this.label();
    // Only child lists are watched, so setting attributes here does not trigger it again.
    this.observer = new MutationObserver(() => this.label());
    this.observer.observe(this.table, { childList: true, subtree: true });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private label(): void {
    const headers = Array.from(this.table.querySelectorAll('thead th'), (th) => visibleText(th));
    if (headers.length === 0) return;
    this.table.setAttribute('data-stack', '');
    for (const row of Array.from(this.table.tBodies).flatMap((b) => Array.from(b.rows))) {
      let column = 0;
      for (const cell of Array.from(row.cells)) {
        const label = cell.colSpan > 1 ? '' : (headers[column] ?? '');
        if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label);
        column += cell.colSpan;
      }
    }
  }
}

/** Header text without the parts meant only for screen readers. */
function visibleText(th: Element): string {
  const copy = th.cloneNode(true) as Element;
  copy.querySelectorAll('.sr-only').forEach((el) => el.remove());
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
}
