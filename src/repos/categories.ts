import { and, asc, desc, eq, isNull, max, sql } from 'drizzle-orm';
import { categories, transactions, type Category, type Kind } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { newId } from '@/lib/ids';

export function listCategories(db: AppDb, kind?: Kind, includeArchived = false): Category[] {
  const conds = [];
  if (kind) conds.push(eq(categories.kind, kind));
  if (!includeArchived) conds.push(eq(categories.archived, false));
  return db
    .select()
    .from(categories)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(categories.kind), asc(categories.sortOrder))
    .all();
}

export function getCategory(db: AppDb, id: string): Category | undefined {
  return db.select().from(categories).where(eq(categories.id, id)).get();
}

export function createCategory(db: AppDb, input: { name: string; kind: Kind; icon: string; color: string }): string {
  const id = newId();
  const last = db.select({ m: max(categories.sortOrder) }).from(categories).where(eq(categories.kind, input.kind)).get();
  db.insert(categories)
    .values({ id, name: input.name.trim(), kind: input.kind, icon: input.icon, color: input.color, sortOrder: (last?.m ?? -1) + 1 })
    .run();
  return id;
}

export function updateCategory(db: AppDb, id: string, patch: Partial<Pick<Category, 'name' | 'icon' | 'color' | 'archived'>>): void {
  db.update(categories).set(patch).where(eq(categories.id, id)).run();
}

/** La categoría más usada del tipo, para preseleccionarla al anotar. */
export function mostUsedCategoryId(db: AppDb, kind: Kind): string | null {
  const row = db
    .select({ id: transactions.categoryId, n: sql<number>`count(*)` })
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(eq(transactions.kind, kind), isNull(transactions.deletedAt), eq(categories.archived, false)))
    .groupBy(transactions.categoryId)
    .orderBy(desc(sql`count(*)`))
    .limit(1)
    .get();
  if (row) return row.id;
  return listCategories(db, kind)[0]?.id ?? null;
}
