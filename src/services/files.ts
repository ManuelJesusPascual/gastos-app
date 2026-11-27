import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getDb } from '@/db/client';
import { SCHEMA_VERSION } from '@/db/migrations';
import { backupFileName, createBackup, validateBackup, type BackupFile, type BackupValidation } from '@/domain/backup';
import { toCsv } from '@/domain/csv';
import { nowIso } from '@/lib/clock';
import { exportAllTables, replaceAllTables } from '@/repos/backup';
import { setSetting } from '@/repos/settings';
import { allTransactionsForExport } from '@/repos/transactions';

export const sha256 = (text: string) => digestStringAsync(CryptoDigestAlgorithm.SHA256, text);

function writeFile(dir: Directory, name: string, content: string): File {
  if (!dir.exists) dir.create({ intermediates: true });
  const file = new File(dir, name);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  return file;
}

async function share(file: File, mimeType: string, dialogTitle: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Compartir no está disponible en este dispositivo');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle, UTI: mimeType === 'application/json' ? 'public.json' : 'public.comma-separated-values-text' });
}

async function buildBackup(): Promise<BackupFile> {
  return createBackup(exportAllTables(getDb()), SCHEMA_VERSION, nowIso(), sha256);
}

/** Genera el .json con todas las tablas y abre el menú de compartir (Google Drive, Descargas…). */
export async function createAndShareBackup(): Promise<void> {
  const backup = await buildBackup();
  const file = writeFile(new Directory(Paths.cache, 'export'), backupFileName(backup.createdAt), JSON.stringify(backup));
  await share(file, 'application/json', 'Guardar copia de seguridad');
  setSetting(getDb(), 'last_backup_at', backup.createdAt);
}

export async function exportCsv(): Promise<void> {
  const rows = allTransactionsForExport(getDb()).map((t) => ({
    occurredAt: t.occurredAt,
    kind: t.kind,
    category: t.categoryName,
    concept: t.concept,
    amountCents: t.amountCents,
    source: t.source,
    note: t.note,
  }));
  const file = writeFile(new Directory(Paths.cache, 'export'), `movimientos-${nowIso().slice(0, 10)}.csv`, toCsv(rows));
  await share(file, 'text/csv', 'Exportar movimientos');
}

export type PickedBackup = { name: string; validation: BackupValidation };

async function readBackup(file: File, name: string): Promise<PickedBackup> {
  let text: string;
  try {
    text = await file.text();
  } catch {
    return { name, validation: { ok: false, reason: 'not-a-backup' } };
  }
  return { name, validation: await validateBackup(text, SCHEMA_VERSION, sha256) };
}

/** Abre el selector de archivos de Android y comprueba el .json antes de tocar nada. */
export async function pickBackup(): Promise<PickedBackup | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  return readBackup(new File(asset.uri), asset.name);
}

/** Carpeta privada donde se guarda lo que había antes de cada importación. */
const safetyDir = () => new Directory(Paths.document, 'copias-automaticas');
const SAFETY_PREFIX = 'antes-de-importar-';

export type SafetyCopy = { name: string; createdAt: string; file: File };

/** Copias automáticas previas a importar, de la más reciente a la más antigua. */
export function listSafetyCopies(): SafetyCopy[] {
  const dir = safetyDir();
  if (!dir.exists) return [];
  return dir
    .list()
    .filter((f): f is File => f instanceof File && f.name.startsWith(SAFETY_PREFIX) && f.name.endsWith('.json'))
    .map((file) => {
      // antes-de-importar-2026-09-27T18-42-00.json → 2026-09-27T18:42:00
      const [day, time = '00-00-00'] = file.name.slice(SAFETY_PREFIX.length, -'.json'.length).split('T');
      return { name: file.name, createdAt: `${day}T${time.replace(/-/g, ':')}`, file };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Abre el menú de compartir para guardar la copia fuera del móvil (Drive, Descargas…). */
export async function shareSafetyCopy(copy: SafetyCopy): Promise<void> {
  await share(copy.file, 'application/json', 'Guardar copia automática');
}

/** Comprueba una copia automática igual que un archivo elegido a mano. */
export function readSafetyCopy(copy: SafetyCopy): Promise<PickedBackup> {
  return readBackup(copy.file, copy.name);
}

/**
 * Sustituye todos los datos por los de la copia. Antes guarda automáticamente una copia de lo
 * que hay ahora (en la carpeta privada de la app) para poder volver atrás desde Ajustes.
 */
export async function restoreBackup(backup: BackupFile): Promise<{ safetyCopy: string }> {
  const current = await buildBackup();
  const safety = writeFile(safetyDir(), `${SAFETY_PREFIX}${current.createdAt.replace(/:/g, '-')}.json`, JSON.stringify(current));
  replaceAllTables(getDb(), backup.data);
  return { safetyCopy: safety.uri };
}
