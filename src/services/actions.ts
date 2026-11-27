import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { getDb } from '@/db/client';
import type { Kind } from '@/db/schema';
import { formatEuros } from '@/domain/money';
import type { RecurrenceRule } from '@/domain/recurrence';
import { nowIso } from '@/lib/clock';
import { logError } from '@/lib/log';
import { invalidateAll } from '@/queries/client';
import { getMainAccount } from '@/repos/accounts';
import { confirmCapture, dismissCapture, processPendingCaptures } from '@/repos/captures';
import { generateDueRecurrences, setRepeat } from '@/repos/recurrences';
import { getSettings } from '@/repos/settings';
import { createTransaction, deleteTransaction, restoreTransaction, updateTransaction } from '@/repos/transactions';
import { useApp } from '@/store/app';
import { rescheduleReminder } from './reminder';

// Operaciones que lanzan las pantallas: escriben en la base, refrescan las consultas y
// reprograman el recordatorio. Las pantallas no llaman a los repositorios para escribir.

export type SaveInput = {
  id?: string;
  kind: Kind;
  amountCents: number;
  categoryId: string;
  occurredAt: string;
  concept: string;
  note: string;
  captureId?: string;
};

export async function saveTransaction(input: SaveInput): Promise<string> {
  const db = getDb();
  const now = nowIso();
  let id = input.id;
  if (id) {
    updateTransaction(db, id, input, now);
  } else {
    id = createTransaction(
      db,
      { ...input, source: input.captureId ? 'wallet' : 'manual', accountId: getMainAccount(db).id },
      now,
    );
    if (input.captureId) confirmCapture(db, input.captureId, id, input.categoryId);
  }
  if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  await invalidateAll();
  rescheduleReminder().catch(logError('rescheduleReminder'));
  return id;
}

/** Borra con aviso «Deshacer» durante 5 s. */
export async function deleteWithUndo(id: string): Promise<void> {
  const db = getDb();
  deleteTransaction(db, id, nowIso());
  await invalidateAll();
  useApp.getState().showToast({
    message: 'Movimiento eliminado',
    actionLabel: 'Deshacer',
    onAction: () => {
      restoreTransaction(getDb(), id);
      invalidateAll();
      rescheduleReminder().catch(logError('rescheduleReminder'));
    },
  });
  rescheduleReminder().catch(logError('rescheduleReminder'));
}

export async function changeRepeat(id: string, rule: RecurrenceRule | 'none'): Promise<void> {
  setRepeat(getDb(), id, rule, nowIso());
  await invalidateAll();
}

export async function discardCapture(id: string): Promise<void> {
  dismissCapture(getDb(), id);
  await invalidateAll();
}

/**
 * Al abrir la app o volver a ella: genera los recurrentes pendientes y guarda las capturas de
 * Wallet que ya tienen regla segura. Avisa de lo que se ha guardado solo.
 */
export async function catchUp(): Promise<void> {
  const db = getDb();
  const now = nowIso();
  const created = generateDueRecurrences(db, now);
  const s = getSettings(db);
  const saved = s.wallet_enabled ? processPendingCaptures(db, { mode: s.wallet_mode, accountId: getMainAccount(db).id, nowIso: now }) : [];
  await invalidateAll();
  if (saved.length === 1) {
    const x = saved[0];
    useApp.getState().showToast({
      message: `${formatEuros(x.amountCents)} en ${x.merchant} · ${x.categoryName}`,
      actionLabel: 'Deshacer',
      onAction: () => {
        deleteTransaction(getDb(), x.transactionId, nowIso());
        dismissCapture(getDb(), x.captureId);
        invalidateAll();
      },
    });
  } else if (saved.length > 1) {
    useApp.getState().showToast({ message: `${saved.length} pagos de Google Wallet guardados` });
  } else if (created > 0) {
    useApp.getState().showToast({ message: created === 1 ? 'Se ha añadido 1 movimiento recurrente' : `Se han añadido ${created} movimientos recurrentes` });
  }
  rescheduleReminder().catch(logError('rescheduleReminder'));
}
