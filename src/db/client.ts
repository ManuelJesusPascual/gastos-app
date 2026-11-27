import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync, openDatabaseSync } from 'expo-sqlite';
import { Platform } from 'react-native';
import { nowIso } from '@/lib/clock';
import { migrate } from './migrate';
import * as schema from './schema';
import { seedIfEmpty } from './seed';
import type { AppDb } from './types';

/** Nombre del archivo. El servicio nativo de Wallet abre este mismo archivo (files/SQLite/gastos.db). */
export const DB_NAME = 'gastos.db';

let instance: AppDb | null = null;

/**
 * Se llama una vez al arrancar. En web (solo para previsualizar) el worker de SQLite tiene que
 * cargarse con una apertura asíncrona antes de que funcionen las llamadas síncronas.
 */
export async function initDb(): Promise<AppDb> {
  if (Platform.OS === 'web' && !instance) {
    const warm = await openDatabaseAsync(DB_NAME);
    await warm.getFirstAsync('SELECT 1');
  }
  return getDb();
}

/** Abre la base, aplica migraciones y precarga los datos la primera vez. */
export function getDb(): AppDb {
  if (instance) return instance;
  const sqlite = openDatabaseSync(DB_NAME);
  // WAL permite que el servicio de Wallet escriba mientras la app tiene la base abierta. busy_timeout va
  // primero: si el servicio está escribiendo, las siguientes órdenes esperan en lugar de fallar al momento.
  sqlite.execSync('PRAGMA busy_timeout = 3000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const db = drizzle(sqlite, { schema }) as unknown as AppDb;
  migrate(db);
  seedIfEmpty(db, nowIso());
  instance = db;
  return db;
}
