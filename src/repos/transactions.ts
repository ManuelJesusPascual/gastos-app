import { and, desc, eq, gte, isNull, like, lt, ne, or, sql, type SQL } from 'drizzle-orm';
import { accounts, categories, transactions, type Kind, type Transaction } from '@/db/schema';
import type { AppDb } from '@/db/types';
import type { Range } from '@/domain/dates';
import type { Cents } from '@/domain/money';
import type { DailySum } from '@/domain/periods';
import type { CategoryTotal } from '@/domain/stats';
import { newId } from '@/lib/ids';

export type TransactionInput = {
  kind: Kind;
  amountCents: Cents;
  categoryId: string;
  occurredAt: string;
  concept?: string | null;
  note?: string | null;
  source?: 'manual' | 'wallet';
  recurrenceId?: string | null;
  accountId: string;
};

export type TransactionView = Transaction & {
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
};

const notDeleted = isNull(transactions.deletedAt);

const viewColumns = {
  id: transactions.id,
  accountId: transactions.accountId,
  categoryId: transactions.categoryId,
  kind: transactions.kind,
  amountCents: transactions.amountCents,
  occurredAt: transactions.occurredAt,
  concept: transactions.concept,
  note: transactions.note,
  source: transactions.source,
  recurrenceId: transactions.recurrenceId,
  createdAt: transactions.createdAt,
  updatedAt: transactions.updatedAt,
  deletedAt: transactions.deletedAt,
  categoryName: categories.name,
  categoryIcon: categories.icon,
  categoryColor: categories.color,
};

function inRange(r: Range): SQL {
  return and(gte(transactions.occurredAt, r.start), lt(transactions.occurredAt, r.end))!;
}

export function createTransaction(db: AppDb, input: TransactionInput, nowIso: string): string {
  if (!(input.amountCents > 0)) throw new Error('El importe debe ser mayor que 0');
  const id = newId();
  db.insert(transactions)
    .values({
      id,
      accountId: input.accountId,
      categoryId: input.categoryId,
      kind: input.kind,
      amountCents: input.amountCents,
      occurredAt: input.occurredAt,
      concept: input.concept?.trim() || null,
      note: input.note?.trim() || null,
      source: input.source ?? 'manual',
      recurrenceId: input.recurrenceId ?? null,
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .run();
  return id;
}

export function updateTransaction(
  db: AppDb,
  id: string,
  patch: Partial<Omit<TransactionInput, 'accountId' | 'source'>>,
  nowIso: string,
): void {
  if (patch.amountCents !== undefined && !(patch.amountCents > 0)) throw new Error('El importe debe ser mayor que 0');
  const set: Partial<Transaction> = { updatedAt: nowIso };
  if (patch.kind !== undefined) set.kind = patch.kind;
  if (patch.amountCents !== undefined) set.amountCents = patch.amountCents;
  if (patch.categoryId !== undefined) set.categoryId = patch.categoryId;
  if (patch.occurredAt !== undefined) set.occurredAt = patch.occurredAt;
  if (patch.concept !== undefined) set.concept = patch.concept?.trim() || null;
  if (patch.note !== undefined) set.note = patch.note?.trim() || null;
  if (patch.recurrenceId !== undefined) set.recurrenceId = patch.recurrenceId;
  db.update(transactions).set(set).where(eq(transactions.id, id)).run();
}

/** Borrado suave: se puede deshacer con restoreTransaction. */
export function deleteTransaction(db: AppDb, id: string, nowIso: string): void {
  db.update(transactions).set({ deletedAt: nowIso }).where(eq(transactions.id, id)).run();
}

export function restoreTransaction(db: AppDb, id: string): void {
  db.update(transactions).set({ deletedAt: null }).where(eq(transactions.id, id)).run();
}

export function getTransaction(db: AppDb, id: string): TransactionView | undefined {
  return db
    .select(viewColumns)
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(eq(transactions.id, id))
    .get();
}

export type ListFilter = { kind?: Kind; search?: string };

export function listTransactions(db: AppDb, range: Range, filter: ListFilter = {}): TransactionView[] {
  const conds: SQL[] = [notDeleted, inRange(range)];
  if (filter.kind) conds.push(eq(transactions.kind, filter.kind));
  const q = filter.search?.trim();
  if (q) {
    const pattern = `%${q.replace(/[%_]/g, (c) => `\\${c}`)}%`;
    conds.push(
      or(
        sql`${transactions.concept} LIKE ${pattern} ESCAPE '\\'`,
        sql`${categories.name} LIKE ${pattern} ESCAPE '\\'`,
        sql`${transactions.note} LIKE ${pattern} ESCAPE '\\'`,
      )!,
    );
  }
  return db
    .select(viewColumns)
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(...conds))
    .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt))
    .all();
}

export function latestTransactions(db: AppDb, limit: number): TransactionView[] {
  return db
    .select(viewColumns)
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(notDeleted)
    .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt))
    .limit(limit)
    .all();
}

const incomeSum = sql<number>`coalesce(sum(case when ${transactions.kind} = 'income' then ${transactions.amountCents} else 0 end), 0)`;
const expenseSum = sql<number>`coalesce(sum(case when ${transactions.kind} = 'expense' then ${transactions.amountCents} else 0 end), 0)`;

export function sumsInRange(db: AppDb, range: Range): { income: Cents; expense: Cents } {
  const row = db.select({ income: incomeSum, expense: expenseSum }).from(transactions).where(and(notDeleted, inRange(range))).get();
  return { income: Number(row?.income ?? 0), expense: Number(row?.expense ?? 0) };
}

/** Sumas por día (como mucho 366 filas); el reparto en barras se hace en src/domain/periods.ts. */
export function dailySums(db: AppDb, range: Range): DailySum[] {
  const day = sql<string>`substr(${transactions.occurredAt}, 1, 10)`;
  return db
    .select({ day, income: incomeSum, expense: expenseSum })
    .from(transactions)
    .where(and(notDeleted, inRange(range)))
    .groupBy(day)
    .all()
    .map((r) => ({ day: r.day, income: Number(r.income), expense: Number(r.expense) }));
}

export function categoryTotals(db: AppDb, range: Range, kind: Kind): CategoryTotal[] {
  return db
    .select({ categoryId: transactions.categoryId, name: categories.name, total: sql<number>`sum(${transactions.amountCents})` })
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(notDeleted, inRange(range), eq(transactions.kind, kind)))
    .groupBy(transactions.categoryId)
    .all()
    .map((r) => ({ ...r, total: Number(r.total) }));
}

export function categorySpent(db: AppDb, categoryId: string, range: Range): Cents {
  const row = db
    .select({ total: sql<number>`coalesce(sum(${transactions.amountCents}), 0)` })
    .from(transactions)
    .where(and(notDeleted, inRange(range), eq(transactions.categoryId, categoryId)))
    .get();
  return Number(row?.total ?? 0);
}

/** Saldo total = saldo inicial de las cuentas + ingresos − gastos no borrados. Se calcula al leer. */
export function totalBalance(db: AppDb): Cents {
  const initial = db.select({ s: sql<number>`coalesce(sum(${accounts.initialBalanceCents}), 0)` }).from(accounts).get();
  const sums = db.select({ income: incomeSum, expense: expenseSum }).from(transactions).where(notDeleted).get();
  return Number(initial?.s ?? 0) + Number(sums?.income ?? 0) - Number(sums?.expense ?? 0);
}

/** Posible duplicado de un pago capturado de Wallet: mismo importe y mismo día. */
export function findWalletDuplicate(db: AppDb, amountCents: Cents, day: string, excludeId?: string): TransactionView | undefined {
  const conds: SQL[] = [
    notDeleted,
    eq(transactions.source, 'wallet'),
    eq(transactions.kind, 'expense'),
    eq(transactions.amountCents, amountCents),
    like(transactions.occurredAt, `${day}%`),
  ];
  if (excludeId) conds.push(ne(transactions.id, excludeId));
  return db
    .select(viewColumns)
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(...conds))
    .get();
}

export function countOnDay(db: AppDb, day: string): number {
  const row = db
    .select({ n: sql<number>`count(*)` })
    .from(transactions)
    .where(and(notDeleted, like(transactions.occurredAt, `${day}%`)))
    .get();
  return Number(row?.n ?? 0);
}

export function allTransactionsForExport(db: AppDb): TransactionView[] {
  return db
    .select(viewColumns)
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(notDeleted)
    .orderBy(transactions.occurredAt)
    .all();
}
