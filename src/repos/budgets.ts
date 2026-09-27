import { and, eq, isNull } from 'drizzle-orm';
import { budgets } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { effectiveBudget, type BudgetRow } from '@/domain/budgets';
import type { Cents } from '@/domain/money';
import { newId } from '@/lib/ids';

export function listBudgetRows(db: AppDb): BudgetRow[] {
  return db
    .select({ categoryId: budgets.categoryId, amountCents: budgets.amountCents, validFrom: budgets.validFrom })
    .from(budgets)
    .all();
}

/**
 * Cambiar un presupuesto crea una fila nueva desde el mes indicado, para que los meses pasados
 * conserven su límite. Si ya había una fila para ese mismo mes, se actualiza. 0 = sin presupuesto.
 */
export function setBudget(db: AppDb, categoryId: string | null, amountCents: Cents, validFrom: string): void {
  const cond = and(categoryId ? eq(budgets.categoryId, categoryId) : isNull(budgets.categoryId), eq(budgets.validFrom, validFrom));
  const existing = db.select().from(budgets).where(cond).get();
  if (existing) {
    db.update(budgets).set({ amountCents }).where(eq(budgets.id, existing.id)).run();
  } else {
    db.insert(budgets).values({ id: newId(), categoryId, amountCents, validFrom }).run();
  }
}

export function getBudget(db: AppDb, categoryId: string | null, monthEnd: string): Cents | null {
  return effectiveBudget(listBudgetRows(db), categoryId, monthEnd);
}
