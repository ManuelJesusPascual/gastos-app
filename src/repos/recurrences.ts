import { eq } from 'drizzle-orm';
import { recurrences, transactions, type Kind } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { fromLocalIso } from '@/domain/dates';
import { dueOccurrences, nextOccurrence, type RecurrenceRule } from '@/domain/recurrence';
import { newId } from '@/lib/ids';
import { createTransaction, getTransaction } from './transactions';

export type RecurrenceTemplate = {
  kind: Kind;
  amountCents: number;
  categoryId: string;
  accountId: string;
  concept: string | null;
  note: string | null;
  /** Día del mes en que cae (para la regla mensual y anual). */
  anchorDay: number;
};

export function getRecurrence(db: AppDb, id: string) {
  return db.select().from(recurrences).where(eq(recurrences.id, id)).get();
}

/**
 * Cambia la repetición de un movimiento: crea la regla a partir de él (la próxima fecha es
 * la siguiente a la del movimiento) o, con 'none', desactiva la que tuviera.
 */
export function setRepeat(db: AppDb, transactionId: string, rule: RecurrenceRule | 'none', nowIso: string): void {
  const tx = getTransaction(db, transactionId);
  if (!tx) return;
  db.transaction((t) => {
    if (tx.recurrenceId) {
      t.update(recurrences).set({ active: false }).where(eq(recurrences.id, tx.recurrenceId)).run();
    }
    if (rule === 'none') {
      t.update(transactions).set({ recurrenceId: null, updatedAt: nowIso }).where(eq(transactions.id, transactionId)).run();
      return;
    }
    const anchorDay = fromLocalIso(tx.occurredAt).getDate();
    const template: RecurrenceTemplate = {
      kind: tx.kind,
      amountCents: tx.amountCents,
      categoryId: tx.categoryId,
      accountId: tx.accountId,
      concept: tx.concept,
      note: tx.note,
      anchorDay,
    };
    const id = newId();
    t.insert(recurrences)
      .values({ id, template: JSON.stringify(template), rule, nextRunAt: nextOccurrence(tx.occurredAt, rule, anchorDay), active: true })
      .run();
    t.update(transactions).set({ recurrenceId: id, updatedAt: nowIso }).where(eq(transactions.id, transactionId)).run();
  });
}

/**
 * Al abrir la app: genera los movimientos pendientes de cada regla activa hasta hoy.
 * Se guardan como movimientos normales, editables uno a uno. Devuelve cuántos ha creado.
 */
export function generateDueRecurrences(db: AppDb, nowIso: string): number {
  const active = db.select().from(recurrences).where(eq(recurrences.active, true)).all();
  let created = 0;
  db.transaction((t) => {
    for (const r of active) {
      const tpl = JSON.parse(r.template) as RecurrenceTemplate;
      const { due, nextRunAt } = dueOccurrences(r.nextRunAt, r.rule, tpl.anchorDay, nowIso);
      if (due.length === 0) continue;
      for (const occurredAt of due) {
        createTransaction(
          t as unknown as AppDb,
          { ...tpl, occurredAt, recurrenceId: r.id, source: 'manual' },
          nowIso,
        );
        created++;
      }
      t.update(recurrences).set({ nextRunAt }).where(eq(recurrences.id, r.id)).run();
    }
  });
  return created;
}
