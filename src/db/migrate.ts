import { sql } from 'drizzle-orm';
import { MIGRATIONS } from './migrations';
import type { AppDb } from './types';

export function getSchemaVersion(db: AppDb): number {
  const row = db.get<{ user_version: number }>(sql`PRAGMA user_version`);
  return row?.user_version ?? 0;
}

/**
 * Aplica las migraciones pendientes. Cada una y su número de versión van en la misma transacción:
 * si la app se cierra a medias, la base queda en la versión anterior y la migración se repite entera.
 */
export function migrate(db: AppDb): number {
  let version = getSchemaVersion(db);
  while (version < MIGRATIONS.length) {
    const statements = MIGRATIONS[version];
    const next = version + 1;
    db.transaction((tx) => {
      for (const s of statements) tx.run(sql.raw(s));
      tx.run(sql.raw(`PRAGMA user_version = ${next}`));
    });
    version = next;
  }
  return version;
}
