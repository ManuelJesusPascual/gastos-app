import { router } from 'expo-router';
import { Alert } from 'react-native';
import { BACKUP_ERROR_MESSAGES } from '@/domain/backup';
import { useImport } from '@/store/importing';
import { pickBackup, readSafetyCopy, type PickedBackup, type SafetyCopy } from './files';

/** Si la copia es válida abre el panel de confirmación; si no, explica por qué. */
function openImport(picked: PickedBackup, opts: { replace?: boolean }): void {
  if (!picked.validation.ok) {
    Alert.alert('No se puede importar', BACKUP_ERROR_MESSAGES[picked.validation.reason] + '\n\nNo se ha tocado ningún dato.');
    return;
  }
  useImport.getState().set({ name: picked.name, backup: picked.validation.backup, summary: picked.validation.summary });
  if (opts.replace) router.replace('/importar');
  else router.push('/importar');
}

/** Elige un .json, lo valida y, si es correcto, abre el panel de confirmación. */
export async function chooseBackupToImport(opts: { replace?: boolean } = {}): Promise<void> {
  const picked = await pickBackup();
  if (picked) openImport(picked, opts);
}

/** Restaurar una copia automática pasa por la misma validación y confirmación que importar un archivo. */
export async function chooseSafetyCopyToImport(copy: SafetyCopy): Promise<void> {
  openImport(await readSafetyCopy(copy), {});
}
