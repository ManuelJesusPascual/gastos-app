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

export const CATEGORY_NAME_MAX = 30;

const comparable = (s: string) => s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Nombre no vacío, de 30 caracteres como mucho y único dentro del tipo (sin distinguir mayúsculas ni
 * acentos, y contando las archivadas). Se comprueba aquí y no con UNIQUE en SQLite: una base que ya
 * tenga duplicados haría fallar la migración y la app no abriría.
 */
function checkName(db: AppDb, name: string, kind: Kind, exceptId?: string): void {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Escribe un nombre para la categoría');
  if (trimmed.length > CATEGORY_NAME_MAX) throw new Error(`El nombre puede tener como mucho ${CATEGORY_NAME_MAX} caracteres`);
  const same = listCategories(db, kind, true).find((c) => c.id !== exceptId && comparable(c.name) === comparable(trimmed));
  if (same?.archived) throw new Error(`Ya tienes «${same.name}» archivada. Desarchívala en Ajustes › Categorías.`);
  if (same) throw new Error(`Ya existe la categoría «${same.name}»`);
}

export function createCategory(db: AppDb, input: { name: string; kind: Kind; icon: string; color: string }): string {
  checkName(db, input.name, input.kind);
  const id = newId();
  const last = db.select({ m: max(categories.sortOrder) }).from(categories).where(eq(categories.kind, input.kind)).get();
  db.insert(categories)
    .values({ id, name: input.name.trim(), kind: input.kind, icon: input.icon, color: input.color, sortOrder: (last?.m ?? -1) + 1 })
    .run();
  return id;
}

export function updateCategory(db: AppDb, id: string, patch: Partial<Pick<Category, 'name' | 'icon' | 'color' | 'archived'>>): void {
  const current = getCategory(db, id);
  if (!current) throw new Error('La categoría ya no existe');
  if (patch.name !== undefined) {
    checkName(db, patch.name, current.kind, id);
    patch = { ...patch, name: patch.name.trim() };
  }
  if (patch.archived && !current.archived && listCategories(db, current.kind).length <= 1) {
    throw new Error('No puedes archivar la última categoría de este tipo: no podrías anotar movimientos.');
  }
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
