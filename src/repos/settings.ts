import { eq } from 'drizzle-orm';
import { settings } from '@/db/schema';
import type { AppDb } from '@/db/types';

// Preferencias como pares clave-valor. El servicio nativo de Wallet también lee las claves wallet_*.

export type Settings = {
  theme: 'salvia' | 'arena' | 'pizarra' | 'lavanda';
  reminder_enabled: boolean;
  /** "HH:mm" */
  reminder_time: string;
  lock_enabled: boolean;
  last_backup_at: string | null;
  wallet_enabled: boolean;
  /** auto = guardar solo con regla segura; confirm = pedir siempre confirmación. */
  wallet_mode: 'auto' | 'confirm';
  /** Guarda los avisos tal cual para ajustar el lector a tu tarjeta. */
  wallet_test_mode: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'salvia',
  reminder_enabled: false,
  reminder_time: '21:00',
  lock_enabled: false,
  last_backup_at: null,
  wallet_enabled: false,
  wallet_mode: 'auto',
  wallet_test_mode: false,
};

function decode<K extends keyof Settings>(key: K, raw: string): Settings[K] {
  const def = DEFAULT_SETTINGS[key];
  if (typeof def === 'boolean') return (raw === '1') as Settings[K];
  if (key === 'last_backup_at') return (raw || null) as Settings[K];
  return raw as Settings[K];
}

function encode(value: Settings[keyof Settings]): string {
  if (typeof value === 'boolean') return value ? '1' : '0';
  return value ?? '';
}

export function getSettings(db: AppDb): Settings {
  const rows = db.select().from(settings).all();
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in DEFAULT_SETTINGS) {
      const k = r.key as keyof Settings;
      (out as Record<string, unknown>)[k] = decode(k, r.value);
    }
  }
  return out;
}

export function getSetting<K extends keyof Settings>(db: AppDb, key: K): Settings[K] {
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  return row ? decode(key, row.value) : DEFAULT_SETTINGS[key];
}

export function setSetting<K extends keyof Settings>(db: AppDb, key: K, value: Settings[K]): void {
  const v = encode(value);
  db.insert(settings).values({ key, value: v }).onConflictDoUpdate({ target: settings.key, set: { value: v } }).run();
}
