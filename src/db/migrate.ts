import { sql } from 'drizzle-orm';
import { MIGRATIONS } from './migrations';
import type { AppDb } from './types';

export function getSchemaVersion(db: AppDb): number {
  const row = db.get<{ user_version: number }>(sql`PRAGMA user_version`);
  return row?.user_version ?? 0;
}

/** Aplica las migraciones pendientes, cada una en su transacción. */
export function migrate(db: AppDb): number {
  let version = getSchemaVersion(db);
  while (version < MIGRATIONS.length) {
    const statements = MIGRATIONS[version];
    db.transaction((tx) => {
      for (const s of statements) tx.run(sql.raw(s));
    });
    version += 1;
    db.run(sql.raw(`PRAGMA user_version = ${version}`));
  }
  return version;
}
