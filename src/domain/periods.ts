import {
  addDays,
  addMonths,
  daysInMonth,
  monthRange,
  MONTH_LETTERS,
  Range,
  sameYm,
  toLocalIso,
  weekStart,
  WEEKDAY_LETTERS,
  YearMonth,
  ymOf,
} from './dates';
import type { Cents } from './money';

export type PeriodKind = 'semana' | 'mes' | 'año';

export type Bucket = { label: string; range: Range };

export type PeriodBuckets = { range: Range; buckets: Bucket[]; currentIndex: number };

const pad = (n: number) => String(n).padStart(2, '0');
const isoDay = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}T00:00:00`;

/**
 * Divide el periodo en barras.
 * - Semana: 7 barras de lunes a domingo (la semana de hoy si el mes elegido es el actual; si no, la última del mes).
 * - Mes: S1 = días 1–7, S2 = 8–14, S3 = 15–21, S4 = 22–28 y S5 = 29 al final (4 o 5 barras).
 * - Año: una barra por mes, de enero al mes elegido.
 */
export function periodBuckets(kind: PeriodKind, ym: YearMonth, today: Date): PeriodBuckets {
  const isCurrent = sameYm(ym, ymOf(today));
  if (kind === 'semana') {
    const ref = isCurrent ? today : new Date(ym.year, ym.month, daysInMonth(ym));
    const start = weekStart(ref);
    const buckets = WEEKDAY_LETTERS.map((label, i) => ({
      label,
      range: { start: toLocalIso(addDays(start, i)), end: toLocalIso(addDays(start, i + 1)) },
    }));
    const currentIndex = (ref.getDay() + 6) % 7;
    return { range: { start: buckets[0].range.start, end: buckets[6].range.end }, buckets, currentIndex };
  }
  if (kind === 'mes') {
    const dim = daysInMonth(ym);
    const month = monthRange(ym);
    const buckets: Bucket[] = [];
    for (let i = 0, first = 1; first <= dim; i++, first += 7) {
      const isLast = first + 7 > dim;
      const end = isLast ? month.end : isoDay(ym.year, ym.month, first + 7);
      buckets.push({ label: `S${i + 1}`, range: { start: isoDay(ym.year, ym.month, first), end } });
      if (isLast) break;
    }
    const refDay = isCurrent ? today.getDate() : dim;
    const currentIndex = Math.min(buckets.length - 1, Math.floor((refDay - 1) / 7));
    return { range: month, buckets, currentIndex };
  }
  const buckets: Bucket[] = [];
  for (let m = 0; m <= ym.month; m++) {
    buckets.push({ label: MONTH_LETTERS[m], range: monthRange({ year: ym.year, month: m }) });
  }
  return { range: { start: buckets[0].range.start, end: monthRange(ym).end }, buckets, currentIndex: ym.month };
}

export type DailySum = { day: string; income: Cents; expense: Cents };

export type BarValue = { label: string; income: Cents; expense: Cents; current: boolean };

/** Reparte las sumas diarias en las barras del periodo. */
export function aggregateBuckets(period: PeriodBuckets, days: DailySum[]): BarValue[] {
  const bars = period.buckets.map((b, i) => ({ label: b.label, income: 0, expense: 0, current: i === period.currentIndex }));
  for (const d of days) {
    const iso = `${d.day}T00:00:00`;
    const idx = period.buckets.findIndex((b) => iso >= b.range.start && iso < b.range.end);
    if (idx < 0) continue;
    bars[idx].income += d.income;
    bars[idx].expense += d.expense;
  }
  return bars;
}

/** Altura de cada barra proporcional al valor más alto del periodo (mínimo visible de minPx). */
export function barHeights(bars: BarValue[], maxPx: number, minPx = 3): { income: number; expense: number }[] {
  const max = Math.max(0, ...bars.flatMap((b) => [b.income, b.expense]));
  return bars.map((b) => ({
    income: max === 0 ? minPx : Math.max(minPx, Math.round((b.income / max) * maxPx)),
    expense: max === 0 ? minPx : Math.max(minPx, Math.round((b.expense / max) * maxPx)),
  }));
}

export function previousMonth(ym: YearMonth): YearMonth {
  return addMonths(ym, -1);
}
