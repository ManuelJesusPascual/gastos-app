import { daysInMonth, fromLocalIso, LocalIso, toLocalIso } from './dates';

export type RecurrenceRule = 'weekly' | 'monthly' | 'yearly';

export const RULE_LABELS: Record<RecurrenceRule | 'none', string> = {
  none: 'No',
  weekly: 'Cada semana',
  monthly: 'Cada mes',
  yearly: 'Cada año',
};

/**
 * Siguiente fecha tras `from`. En la regla mensual se conserva el día de anclaje:
 * una nómina del 31 cae el 30 en abril y vuelve al 31 en mayo.
 */
export function nextOccurrence(from: LocalIso, rule: RecurrenceRule, anchorDay: number): LocalIso {
  const d = fromLocalIso(from);
  const h = d.getHours(), mi = d.getMinutes(), s = d.getSeconds();
  if (rule === 'weekly') return toLocalIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7, h, mi, s));
  const monthsAhead = rule === 'monthly' ? 1 : 12;
  const idx = d.getFullYear() * 12 + d.getMonth() + monthsAhead;
  const ym = { year: Math.floor(idx / 12), month: idx % 12 };
  const day = Math.min(anchorDay, daysInMonth(ym));
  return toLocalIso(new Date(ym.year, ym.month, day, h, mi, s));
}

/** Fechas pendientes de generar hasta `now` (incluida) y la próxima que queda programada. */
export function dueOccurrences(
  nextRunAt: LocalIso,
  rule: RecurrenceRule,
  anchorDay: number,
  now: LocalIso,
  limit = 500,
): { due: LocalIso[]; nextRunAt: LocalIso } {
  const due: LocalIso[] = [];
  let next = nextRunAt;
  while (next <= now && due.length < limit) {
    due.push(next);
    next = nextOccurrence(next, rule, anchorDay);
  }
  return { due, nextRunAt: next };
}
