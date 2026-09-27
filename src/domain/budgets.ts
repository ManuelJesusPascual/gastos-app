import type { Cents } from './money';

export type BudgetLevel = 'ok' | 'warning' | 'over';

export type BudgetStatus = {
  spent: Cents;
  limit: Cents | null;
  /** Porcentaje gastado del límite (0–100, recortado) o, sin límite, porcentaje del total del mes. */
  percent: number;
  level: BudgetLevel;
};

export const WARNING_RATIO = 0.8;

/** Gastado en la categoría este mes ÷ límite. Al 80 % avisa; al 100 % se da por superado. */
export function budgetStatus(spent: Cents, limit: Cents | null, monthTotal: Cents): BudgetStatus {
  if (limit && limit > 0) {
    const ratio = spent / limit;
    return {
      spent,
      limit,
      percent: Math.min(100, Math.round(ratio * 100)),
      level: ratio >= 1 ? 'over' : ratio >= WARNING_RATIO ? 'warning' : 'ok',
    };
  }
  return { spent, limit: null, percent: monthTotal > 0 ? Math.round((spent / monthTotal) * 100) : 0, level: 'ok' };
}

export type BudgetRow = { categoryId: string | null; amountCents: Cents; validFrom: string };

/**
 * Límite vigente en un mes: la fila más reciente cuyo valid_from sea anterior al fin del mes.
 * Un límite de 0 significa «sin presupuesto».
 */
export function effectiveBudget(rows: BudgetRow[], categoryId: string | null, monthEnd: string): Cents | null {
  let best: BudgetRow | null = null;
  for (const r of rows) {
    if (r.categoryId !== categoryId || r.validFrom >= monthEnd) continue;
    if (!best || r.validFrom > best.validFrom) best = r;
  }
  return best && best.amountCents > 0 ? best.amountCents : null;
}

/** (este mes − mes anterior) ÷ mes anterior, redondeado a entero. Null si el mes anterior fue 0. */
export function monthOverMonth(current: Cents, previous: Cents): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
