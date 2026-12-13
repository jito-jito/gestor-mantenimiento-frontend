import {
  ViewEncapsulation,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  DestroyRef,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  CalendarDatePipe,
  CalendarEvent,
  CalendarMonthViewComponent,
  CalendarMonthViewDay,
  CalendarNextViewDirective,
  CalendarPreviousViewDirective,
  CalendarTodayDirective,
  CalendarView,
} from 'angular-calendar';
import { isSameDay, isSameMonth } from 'date-fns';
import { EXECUTION_STATUS_LABELS } from '../../../shared/models/labels';
import { ExecutionStatus, PreventiveExecution } from '../models/preventive';

/** Chip colours of each execution status (styles.css): background, text. */
const STATUS_COLORS: Record<
  ExecutionStatus,
  { primary: string; secondary: string; secondaryText: string }
> = {
  PLANNED: { primary: '#3e4550', secondary: '#eceef1', secondaryText: '#3e4550' },
  IN_PROGRESS: { primary: '#075985', secondary: '#e0f2fe', secondaryText: '#075985' },
  DONE: { primary: '#166534', secondary: '#e3f4ea', secondaryText: '#166534' },
  OVERDUE: { primary: '#a11a12', secondary: '#fde8e7', secondaryText: '#a11a12' },
  CANCELLED: { primary: '#4b5563', secondary: '#eceef1', secondaryText: '#4b5563' },
};

/** «2026-12-15» as a local date (no time zone shift). */
export function localDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * RF-07: month calendar of preventive executions (angular-calendar). Each execution is an all-day
 * event coloured by status; clicking a day opens its list, and clicking an execution opens it.
 */
@Component({
  selector: 'app-execution-calendar',
  imports: [
    RouterLink,
    CalendarMonthViewComponent,
    CalendarPreviousViewDirective,
    CalendarNextViewDirective,
    CalendarTodayDirective,
    CalendarDatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The library's markup lives in child components, so its theme cannot be encapsulated.
  encapsulation: ViewEncapsulation.None,
  styleUrl: './execution-calendar.css',
  template: `
    <div class="cal-toolbar">
      <div class="cal-nav" role="group" aria-label="Cambiar mes">
        <button
          type="button"
          mwlCalendarPreviousView
          [view]="view"
          [viewDate]="viewDate()"
          (viewDateChange)="changeMonth($event)"
          aria-label="Mes anterior"
        >
          ‹
        </button>
        <button
          type="button"
          mwlCalendarToday
          [viewDate]="viewDate()"
          (viewDateChange)="changeMonth($event)"
        >
          Hoy
        </button>
        <button
          type="button"
          mwlCalendarNextView
          [view]="view"
          [viewDate]="viewDate()"
          (viewDateChange)="changeMonth($event)"
          aria-label="Mes siguiente"
        >
          ›
        </button>
      </div>
      <h2 class="cal-title">{{ viewDate() | calendarDate: 'monthViewTitle' : 'es-CL' : 1 }}</h2>
      <ul class="cal-legend" aria-label="Estados">
        @for (s of legend; track s.status) {
          <li>
            <span class="chip" [attr.data-exec]="s.status">{{ s.label }}</span>
          </li>
        }
      </ul>
    </div>
    <ng-template #header let-days="days">
      <div class="cal-cell-row cal-header" role="row">
        @for (d of days; track d.date.toISOString()) {
          @let name = d.date | calendarDate: 'monthViewColumnHeader' : 'es-CL';
          <div class="cal-cell" [class.cal-weekend]="d.isWeekend" role="columnheader">
            <span class="day-long">{{ name }}</span>
            <span class="day-short" aria-hidden="true">{{ name.slice(0, 2) }}</span>
          </div>
        }
      </div>
    </ng-template>
    <ng-template #cell let-day="day">
      <div class="cell">
        <span class="cal-day-number">{{
          day.date | calendarDate: 'monthViewDayNumber' : 'es-CL'
        }}</span>
        <ul class="cell-events">
          @for (ev of day.events.slice(0, maxPerDay); track ev.meta.id) {
            <li>
              <a
                class="cell-event"
                [attr.data-exec]="ev.meta.status"
                [routerLink]="['/preventivos/ejecuciones', ev.meta.id]"
                [title]="ev.title"
                (click)="$event.stopPropagation()"
                >{{ ev.meta.planName }}</a
              >
            </li>
          }
        </ul>
        @if (day.events.length > maxPerDay) {
          <span class="cell-more">+{{ day.events.length - maxPerDay }} más</span>
        }
      </div>
    </ng-template>
    <div class="cal-frame">
      <mwl-calendar-month-view
        [viewDate]="viewDate()"
        [events]="events()"
        [cellTemplate]="cell"
        [headerTemplate]="header"
        [activeDayIsOpen]="openDay() !== null"
        [activeDay]="openDay() ?? viewDate()"
        [weekStartsOn]="1"
        locale="es-CL"
        (dayClicked)="dayClicked($event.day)"
        (eventClicked)="open($event.event)"
      />
    </div>
  `,
})
export class ExecutionCalendar {
  readonly executions = input.required<PreventiveExecution[]>();
  readonly viewDate = input.required<Date>();
  readonly viewDateChange = output<Date>();

  private readonly router = inject(Router);
  protected readonly view = CalendarView.Month;
  /** Executions shown inside a day cell; the rest open below the week with a click on the day. */
  protected readonly maxPerDay = 3;
  /**
   * Phones show each execution as a dot (execution-calendar.css); a tap on a day with executions
   * opens its list below the week, where each one is a link.
   */
  protected readonly compact = signal(false);
  /** Day whose full list is open below its week (only days with more than maxPerDay). */
  protected readonly openDay = signal<Date | null>(null);

  protected readonly legend = (Object.keys(STATUS_COLORS) as ExecutionStatus[]).map((status) => ({
    status,
    label: EXECUTION_STATUS_LABELS[status],
  }));

  protected readonly events = computed<CalendarEvent<PreventiveExecution>[]>(() =>
    this.executions().map((e) => ({
      start: localDate(e.scheduledFor),
      allDay: true,
      title: `${e.planName} · ${e.assetCode} ${e.assetName} · ${e.technicianName || 'sin técnico'} (${EXECUTION_STATUS_LABELS[e.status]})`,
      color: STATUS_COLORS[e.status],
      meta: e,
    })),
  );

  constructor() {
    const media = window.matchMedia('(max-width: 720px)');
    const update = () => {
      this.compact.set(media.matches);
      this.openDay.set(null);
    };
    update();
    media.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() => media.removeEventListener('change', update));
  }

  protected changeMonth(date: Date): void {
    this.openDay.set(null);
    this.viewDateChange.emit(date);
  }

  protected dayClicked(day: CalendarMonthViewDay): void {
    const open = this.openDay();
    const limit = this.compact() ? 0 : this.maxPerDay;
    const busy = day.events.length > limit && isSameMonth(day.date, this.viewDate());
    this.openDay.set(!busy || (open && isSameDay(open, day.date)) ? null : day.date);
  }

  protected open(event: CalendarEvent<PreventiveExecution>): void {
    if (event.meta) void this.router.navigate(['/preventivos/ejecuciones', event.meta.id]);
  }
}
