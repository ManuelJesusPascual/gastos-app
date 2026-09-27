// Formato del archivo de copia de seguridad (.json) y su validación.
// Todo es puro: la función de hash se inyecta para poder probarlo sin el móvil.

export const BACKUP_APP_ID = 'gastos-app';

export const BACKUP_TABLES = [
  'accounts',
  'categories',
  'transactions',
  'budgets',
  'recurrences',
  'captures',
  'merchant_rules',
  'settings',
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];

export type Row = Record<string, unknown>;

export type BackupData = Record<BackupTable, Row[]>;

export type BackupFile = {
  app: typeof BACKUP_APP_ID;
  schemaVersion: number;
  createdAt: string;
  checksum: string;
  data: BackupData;
};

export type HashFn = (text: string) => Promise<string>;

/** JSON con las claves ordenadas, para que la suma de comprobación no dependa del orden de las columnas. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

export async function createBackup(data: BackupData, schemaVersion: number, createdAt: string, hash: HashFn): Promise<BackupFile> {
  return { app: BACKUP_APP_ID, schemaVersion, createdAt, checksum: await hash(stableStringify(data)), data };
}

export type BackupSummary = {
  movements: number;
  firstDate: string | null;
  lastDate: string | null;
  categories: number;
  merchantRules: number;
};

export function summarizeBackup(data: BackupData): BackupSummary {
  const tx = data.transactions.filter((t) => !t.deleted_at);
  const dates = tx.map((t) => String(t.occurred_at)).sort();
  return {
    movements: tx.length,
    firstDate: dates[0] ?? null,
    lastDate: dates[dates.length - 1] ?? null,
    categories: data.categories.filter((c) => !c.archived).length,
    merchantRules: data.merchant_rules.length,
  };
}

/**
 * Transformaciones de los datos de una copia antigua para llevarla al esquema actual.
 * La clave es la versión de origen: UPGRADES[1] convierte datos v1 en v2, etc.
 */
const UPGRADES: Record<number, (data: BackupData) => BackupData> = {};

export function upgradeBackupData(data: BackupData, from: number, to: number): BackupData {
  let d = data;
  for (let v = from; v < to; v++) {
    const up = UPGRADES[v];
    if (up) d = up(d);
  }
  return d;
}

export type BackupValidation =
  | { ok: true; backup: BackupFile; summary: BackupSummary }
  | { ok: false; reason: 'not-a-backup' | 'corrupted' | 'newer-version' };

export const BACKUP_ERROR_MESSAGES: Record<'not-a-backup' | 'corrupted' | 'newer-version', string> = {
  'not-a-backup': 'El archivo no es una copia de esta app.',
  corrupted: 'El archivo está dañado: su contenido no coincide con la suma de comprobación.',
  'newer-version': 'La copia es de una versión más nueva de la app. Actualiza la app para importarla.',
};

/** Comprueba el archivo antes de tocar nada: que sea de esta app, que la versión sea compatible y que no esté dañado. */
export async function validateBackup(text: string, currentSchemaVersion: number, hash: HashFn): Promise<BackupValidation> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-a-backup' };
  }
  const f = parsed as Partial<BackupFile> | null;
  if (!f || typeof f !== 'object' || f.app !== BACKUP_APP_ID || typeof f.schemaVersion !== 'number' || !f.data || typeof f.data !== 'object') {
    return { ok: false, reason: 'not-a-backup' };
  }
  if (f.schemaVersion > currentSchemaVersion) return { ok: false, reason: 'newer-version' };
  for (const t of BACKUP_TABLES) {
    if (!Array.isArray((f.data as Record<string, unknown>)[t])) return { ok: false, reason: 'corrupted' };
  }
  if (typeof f.checksum !== 'string' || (await hash(stableStringify(f.data))) !== f.checksum) {
    return { ok: false, reason: 'corrupted' };
  }
  const data = upgradeBackupData(f.data as BackupData, f.schemaVersion, currentSchemaVersion);
  const backup: BackupFile = { ...(f as BackupFile), data, schemaVersion: currentSchemaVersion };
  return { ok: true, backup, summary: summarizeBackup(data) };
}

export function backupFileName(createdAt: string): string {
  return `copia-gastos-${createdAt.slice(0, 10)}.json`;
}
