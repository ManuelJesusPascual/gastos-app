import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from './schema';

/**
 * Base de datos síncrona de Drizzle. En la app es expo-sqlite; en las pruebas, better-sqlite3 en memoria.
 * Los repositorios reciben siempre este tipo para no depender del driver.
 */
export type AppDb = BaseSQLiteDatabase<'sync', any, typeof schema>;
