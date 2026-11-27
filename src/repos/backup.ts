import { sql } from 'drizzle-orm';
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import * as schema from '@/db/schema';
import type { AppDb } from '@/db/types';
import { BACKUP_TABLES, type BackupData, type BackupTable, type Row } from '@/domain/backup';

const TABLES: Record<BackupTable, SQLiteTable> = {
  accounts: schema.accounts,
  categories: schema.categories,
  transactions: schema.transactions,
  budgets: schema.budgets,
  recurrences: schema.recurrences,
  captures: schema.captures,
  merchant_rules: schema.merchantRules,
  settings: schema.settings,
};

const COLUMNS = Object.fromEntries(
  BACKUP_TABLES.map((t) => [t, new Set(getTableConfig(TABLES[t]).columns.map((c) => c.name))]),
) as Record<BackupTable, Set<string>>;

/** Fechas que la app vuelve a leer como texto ISO local («2026-09-27T18:42:00»). */
const DATE_COLUMNS: Partial<Record<BackupTable, string[]>> = {
  transactions: ['occurred_at', 'created_at', 'updated_at'],
  captures: ['captured_at'],
  recurrences: ['next_run_at'],
};
const LOCAL_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

/**
 * La suma de comprobación detecta un archivo dañado, pero no uno hecho a mano: cada fila debe tener
 * solo columnas de la tabla, valores simples, fechas legibles e importes enteros. Lo demás (tipos de
 * movimiento, importes positivos, claves ajenas) lo comprueba SQLite al insertar.
 */
function checkRow(table: BackupTable, row: Row): void {
  if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(`Fila no válida en ${table}`);
  for (const [col, value] of Object.entries(row)) {
    if (!COLUMNS[table].has(col)) throw new Error(`Columna no válida en la copia: ${table}.${col}`);
    if (value !== null && !['string', 'number'].includes(typeof value)) throw new Error(`Valor no válido en ${table}.${col}`);
  }
  for (const col of DATE_COLUMNS[table] ?? []) {
    const v = row[col];
    if (v != null && (typeof v !== 'string' || !LOCAL_ISO.test(v))) throw new Error(`Fecha no válida en ${table}.${col}: ${String(v)}`);
  }
  if ('amount_cents' in row && row.amount_cents !== null && !Number.isSafeInteger(row.amount_cents)) {
    throw new Error(`Importe no válido en ${table}: ${String(row.amount_cents)}`);
  }
}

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
  for (const t of BACKUP_TABLES) data[t].forEach((row) => checkRow(t, row));
  db.transaction((tx) => {
    // Orden inverso: primero las tablas que apuntan a otras (transactions → accounts, categories).
    for (const t of [...BACKUP_TABLES].reverse()) tx.run(sql.raw(`DELETE FROM ${t}`));
    for (const t of BACKUP_TABLES) {
      for (const row of data[t]) {
        const cols = Object.keys(row);
        if (cols.length === 0) continue;
        const values = sql.join(
          cols.map((c) => sql`${row[c] as string | number | null}`),
          sql`, `,
        );
        tx.run(sql`INSERT INTO ${sql.raw(t)} (${sql.raw(cols.join(', '))}) VALUES (${values})`);
      }
    }
  });
}
