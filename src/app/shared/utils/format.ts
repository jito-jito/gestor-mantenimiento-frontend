const DATE_TIME = new Intl.DateTimeFormat('es-CL', {
  timeZone: 'America/Santiago',
  dateStyle: 'short',
  timeStyle: 'short',
});
const DATE = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', dateStyle: 'medium' });

/** UTC instant (ISO 8601) shown in Chile time. */
export function dateTimeCl(value: string | null | undefined): string {
  return value ? DATE_TIME.format(new Date(value)) : '—';
}

/** Calendar date (YYYY-MM-DD) shown as a Chilean date, without time-zone shifts. */
export function dateCl(value: string | null | undefined): string {
  return value ? DATE.format(new Date(`${value}T00:00:00Z`)) : '—';
}

/** Today in Chile as YYYY-MM-DD. */
export function todayCl(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Minutes as "1 h 30 min". */
export function minutesLabel(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const h = Math.floor(value / 60);
  const m = Math.round(value % 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}
