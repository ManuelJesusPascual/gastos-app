import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getDb } from '@/db/client';
import { addDays, dayKey, toLocalIso } from '@/domain/dates';
import { now } from '@/lib/clock';
import { getSettings } from '@/repos/settings';
import { countOnDay } from '@/repos/transactions';

// Recordatorio diario: una notificación local a la hora elegida si ese día no se ha anotado nada.
// Como una notificación programada no puede comprobar nada al dispararse, se programan los
// próximos días uno a uno y se reprograma cada vez que se abre la app o se guarda un movimiento
// (así, si hoy ya anotaste algo, el aviso de hoy desaparece).

const CHANNEL = 'recordatorio';
const DAYS_AHEAD = 7;
const TAG = 'daily-reminder';

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Recordatorio diario',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

export async function rescheduleReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.filter((n) => n.content.data?.tag === TAG).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  const db = getDb();
  const s = getSettings(db);
  if (!s.reminder_enabled) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;

  const [hh, mm] = s.reminder_time.split(':').map(Number);
  const current = now();
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const day = addDays(current, i);
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hh, mm);
    if (at <= current) continue;
    if (i === 0 && countOnDay(db, dayKey(toLocalIso(current))) > 0) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: '¿Has gastado algo hoy?', body: 'Anótalo en 10 segundos para no perder la cuenta.', data: { tag: TAG, url: '/nuevo' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
}
