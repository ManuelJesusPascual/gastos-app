import { router } from 'expo-router';
import { Alert } from 'react-native';
import { BACKUP_ERROR_MESSAGES } from '@/domain/backup';
import { useImport } from '@/store/importing';
import { pickBackup } from './files';

/** Elige un .json, lo valida y, si es correcto, abre el panel de confirmación. */
export async function chooseBackupToImport(opts: { replace?: boolean } = {}): Promise<void> {
  const picked = await pickBackup();
  if (!picked) return;
  if (!picked.validation.ok) {
    Alert.alert('No se puede importar', BACKUP_ERROR_MESSAGES[picked.validation.reason] + '\n\nNo se ha tocado ningún dato.');
    return;
  }
  useImport.getState().set({ name: picked.name, backup: picked.validation.backup, summary: picked.validation.summary });
  if (opts.replace) router.replace('/importar');
  else router.push('/importar');
}
