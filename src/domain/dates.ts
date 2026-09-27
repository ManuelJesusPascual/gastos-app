// Fechas locales en texto ISO sin zona ("2026-09-27T18:42:00"): se ordenan como texto
// y se comparan directamente en SQL. La semana empieza en lunes.

export type LocalIso = string;

/** Mes del calendario: month va de 0 (enero) a 11. */
export type YearMonth = { year: number; month: number };

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export function toLocalIso(d: Date): LocalIso {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function fromLocalIso(s: LocalIso): Date {
  const [date, time = '00:00:00'] = s.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm, ss = 0] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, ss);
}

export function dayKey(s: LocalIso): string {
  return s.slice(0, 10);
}

export function ymOf(d: Date): YearMonth {
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function addMonths(ym: YearMonth, delta: number): YearMonth {
  const idx = ym.year * 12 + ym.month + delta;
  return { year: Math.floor(idx / 12), month: ((idx % 12) + 12) % 12 };
}

export function sameYm(a: YearMonth, b: YearMonth): boolean {
  return a.year === b.year && a.month === b.month;
}

export function daysInMonth(ym: YearMonth): number {
  return new Date(ym.year, ym.month + 1, 0).getDate();
}

/** Intervalo semiabierto [start, end) en texto ISO local. */
export type Range = { start: LocalIso; end: LocalIso };

export function monthRange(ym: YearMonth): Range {
  const next = addMonths(ym, 1);
  return { start: `${ym.year}-${pad(ym.month + 1)}-01T00:00:00`, end: `${next.year}-${pad(next.month + 1)}-01T00:00:00` };
}

export function dayStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds());
}

/** Lunes (a las 00:00) de la semana que contiene d. */
export function weekStart(d: Date): Date {
  const day = (d.getDay() + 6) % 7; // lunes = 0
  return addDays(dayStart(d), -day);
}

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const WEEKDAYS_SHORT = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
export const WEEKDAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const MONTH_LETTERS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function monthTitle(ym: YearMonth): string {
  return `${cap(MONTHS[ym.month])} ${ym.year}`;
}

export function monthName(ym: YearMonth): string {
  return cap(MONTHS[ym.month]);
}

function weekdayIdx(d: Date) {
  return (d.getDay() + 6) % 7;
}

/** "Dom 27" */
export function shortDayLabel(d: Date): string {
  return `${cap(WEEKDAYS_SHORT[weekdayIdx(d)])} ${d.getDate()}`;
}

/** Etiqueta de fecha relativa para listas: "Hoy", "Ayer", "25 sep". */
export function relativeDay(s: LocalIso, now: Date): string {
  const d = fromLocalIso(s);
  const diff = Math.round((dayStart(now).getTime() - dayStart(d).getTime()) / 86400000);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** Cabecera de grupo en Movimientos: "Hoy · dom 27", "Vie 25". */
export function groupDayLabel(day: string, now: Date): string {
  const d = fromLocalIso(`${day}T00:00:00`);
  const wd = `${WEEKDAYS_SHORT[weekdayIdx(d)]} ${d.getDate()}`;
  const rel = relativeDay(`${day}T00:00:00`, now);
  if (rel === 'Hoy' || rel === 'Ayer') return `${rel} · ${wd}`;
  return cap(wd) + (d.getFullYear() !== now.getFullYear() ? ` ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}` : '');
}

/** "Hoy, 27 sep · 18:42" */
export function longDateTime(s: LocalIso, now: Date): string {
  const d = fromLocalIso(s);
  const rel = relativeDay(s, now);
  const date = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  const prefix = rel === 'Hoy' || rel === 'Ayer' ? `${rel}, ${date}` : rel;
  return `${prefix} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "Hoy, 27 sep" para el botón de fecha del formulario. */
export function shortDate(s: LocalIso, now: Date): string {
  const d = fromLocalIso(s);
  const rel = relativeDay(s, now);
  const date = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  return rel === 'Hoy' || rel === 'Ayer' ? `${rel}, ${date}` : rel;
}
