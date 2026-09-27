import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from '@/db/migrate';
import * as schema from '@/db/schema';
import { seedIfEmpty } from '@/db/seed';
import type { AppDb } from '@/db/types';

/** Base SQLite en memoria con las migraciones y las categorías del diseño. */
export function createTestDb(opts: { seed?: boolean } = {}): AppDb {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema }) as unknown as AppDb;
  migrate(db);
  if (opts.seed !== false) seedIfEmpty(db, '2026-01-01T00:00:00');
  return db;
}
