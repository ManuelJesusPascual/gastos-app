import { sql } from 'drizzle-orm';
import type { AppDb } from '@/db/types';
import { BACKUP_TABLES, type BackupData, type Row } from '@/domain/backup';

/** Todas las tablas tal cual están en SQLite (nombres de columna en snake_case). */
export function exportAllTables(db: AppDb): BackupData {
  const data = {} as BackupData;
  for (const t of BACKUP_TABLES) {
    data[t] = db.all<Row>(sql.raw(`SELECT * FROM ${t}`));
  }
  return data;
}

/** Sustituye todos los datos en una sola transacción: o se importa completo o no cambia nada. */
export function replaceAllTables(db: AppDb, data: BackupData): void {
  db.transaction((tx) => {
    // Orden inverso: primero las tablas que apuntan a otras (transactions → accounts, categories).
    for (const t of [...BACKUP_TABLES].reverse()) tx.run(sql.raw(`DELETE FROM ${t}`));
    for (const t of BACKUP_TABLES) {
      for (const row of data[t]) {
        const cols = Object.keys(row);
        if (cols.length === 0) continue;
        for (const c of cols) {
          if (!/^[a-z_]+$/.test(c)) throw new Error(`Columna no válida en la copia: ${c}`);
        }
        const values = sql.join(
          cols.map((c) => sql`${row[c] as string | number | null}`),
          sql`, `,
        );
        tx.run(sql`INSERT INTO ${sql.raw(t)} (${sql.raw(cols.join(', '))}) VALUES (${values})`);
      }
    }
  });
}
