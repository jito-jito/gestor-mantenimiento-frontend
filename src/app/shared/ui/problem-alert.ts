import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Problem } from '../models/api';

/** Shows an API error (RFC 9457) with its request id for support. */
@Component({
  selector: 'app-problem-alert',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problem(); as p) {
      <p class="alert" role="alert">
        {{ p.title }}{{ p.detail ? ': ' + p.detail : '' }}
        @if (p.requestId) {
          <span class="mono"> (ref. {{ p.requestId }})</span>
        }
      </p>
    }
  `,
})
export class ProblemAlert {
  readonly problem = input<Problem | null>(null);
}
