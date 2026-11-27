import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform } from 'react-native';
import * as Wallet from '@modules/wallet-listener';
import { getDb } from '@/db/client';
import { fromLocalIso, longDateTime, monthRange, MONTHS_SHORT, ymOf } from '@/domain/dates';
import { formatEuros } from '@/domain/money';
import { now } from '@/lib/clock';
import { logError } from '@/lib/log';
import { invalidateAll } from '@/queries/client';
import { useCategories, useCategoryBudgets, useSettings } from '@/queries/hooks';
import { setInitialBalance } from '@/repos/accounts';
import { setBudget } from '@/repos/budgets';
import { setSetting, type Settings } from '@/repos/settings';
import { createAndShareBackup, exportCsv, listSafetyCopies, shareSafetyCopy, type SafetyCopy } from '@/services/files';
import { chooseBackupToImport, chooseSafetyCopyToImport } from '@/services/importFlow';
import { authenticate, biometricsAvailable, setPrivacyScreen } from '@/services/lock';
import { ensureNotificationPermission, rescheduleReminder } from '@/services/reminder';
import { useApp } from '@/store/app';
import { AmountSheet, ChoiceSheet } from '@/ui/pickers';
import { Screen } from '@/ui/Screen';
import { SettingRow, SettingsGroup } from '@/ui/Settings';
import { Switch } from '@/ui/Switch';
import { Text } from '@/ui/Text';
import { THEME_LABELS, type ThemeName } from '@/ui/theme';
import { useDateTimePicker } from '@/ui/useDateTimePicker';

type Sheet = 'initial' | 'budget' | 'theme' | 'safety' | null;

function lastBackupLabel(iso: string | null) {
  if (!iso) return 'Nunca';
  const d = fromLocalIso(iso);
  return `Última: ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export default function Ajustes() {
  const { data: s } = useSettings();
  const { data: cats } = useCategories();
  const { data: budgets } = useCategoryBudgets(ymOf(now()));
  const setTheme = useApp((st) => st.setTheme);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [safetyCopies, setSafetyCopies] = useState<SafetyCopy[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [walletPermission, setWalletPermission] = useState(Wallet.isPermissionGranted());
  const [walletConnected, setWalletConnected] = useState(Wallet.isServiceConnected());
  const picker = useDateTimePicker();

  const checkWallet = useCallback(() => {
    setWalletPermission(Wallet.isPermissionGranted());
    setWalletConnected(Wallet.isServiceConnected());
  }, []);

  // El permiso se da fuera de la app: se vuelve a comprobar al volver a esta pantalla.
  useFocusEffect(checkWallet);

  /** Android enlaza el servicio en segundo plano: se comprueba otra vez al cabo de un momento. */
  const reconnectWallet = () => {
    Wallet.requestRebind();
    setTimeout(checkWallet, 1500);
  };

  if (!s) return <Screen>{null}</Screen>;

  const set = async <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSetting(getDb(), key, value);
    await invalidateAll();
  };

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      Alert.alert('No se pudo completar', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
      invalidateAll();
    }
  };

  const toggleWallet = async (on: boolean) => {
    await set('wallet_enabled', on);
    if (!on) return;
    // Android 13+: sin este permiso no se ve el aviso del pago guardado ni su «Deshacer».
    const canNotify = await ensureNotificationPermission();
    if (!canNotify && Wallet.isPermissionGranted()) {
      Alert.alert('Sin avisos', 'Los pagos se leerán, pero no verás el aviso con «Deshacer». Activa las notificaciones de Gastos en los ajustes del móvil.');
    }
    if (!Wallet.isPermissionGranted()) {
      Alert.alert(
        'Permiso de notificaciones',
        'Para leer los pagos, Android pide activar «Acceso a notificaciones» para Gastos. La app solo lee los avisos de Google Wallet e ignora los demás.',
        [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Abrir ajustes', onPress: () => Wallet.openPermissionSettings() },
        ],
      );
    }
  };

  const toggleReminder = async (on: boolean) => {
    if (on && !(await ensureNotificationPermission())) {
      Alert.alert('Sin permiso', 'Activa las notificaciones de Gastos en los ajustes del móvil para recibir el recordatorio.');
      return;
    }
    await set('reminder_enabled', on);
    rescheduleReminder().catch(logError('rescheduleReminder'));
  };

  const pickReminderTime = () => {
    const [hh, mm] = s.reminder_time.split(':').map(Number);
    const base = new Date();
    base.setHours(hh, mm, 0, 0);
    picker.open({
      mode: 'time',
      value: base,
      onPick: async (d) => {
        await set('reminder_time', `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
        rescheduleReminder().catch(logError('rescheduleReminder'));
      },
    });
  };

  const toggleLock = async (on: boolean) => {
    if (on) {
      if (!(await biometricsAvailable())) {
        Alert.alert('No disponible', 'Configura la huella o el reconocimiento facial en los ajustes del móvil para usar el bloqueo.');
        return;
      }
      if (!(await authenticate())) return;
    }
    await set('lock_enabled', on);
    setPrivacyScreen(on);
  };

  const openSafetyCopies = () => {
    const list = listSafetyCopies();
    if (list.length === 0) {
      Alert.alert('Copias automáticas', 'Aún no hay ninguna. Se guarda una cada vez que importas una copia de seguridad.');
      return;
    }
    setSafetyCopies(list);
    setSheet('safety');
  };

  const actOnSafetyCopy = (name: string) => {
    const copy = safetyCopies.find((c) => c.name === name);
    if (!copy) return;
    Alert.alert(`Copia del ${longDateTime(copy.createdAt, now())}`, 'Guárdala fuera del móvil o vuelve a esos datos.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Compartir', onPress: () => run('safety', () => shareSafetyCopy(copy)) },
      { text: 'Restaurar', onPress: () => run('safety', () => chooseSafetyCopyToImport(copy)) },
    ]);
  };

  const monthStart = monthRange(ymOf(now())).start;
  const walletAvailable = Wallet.available;

  return (
    <Screen gap={16}>
      <Text size={30} weight="extrabold" style={{ letterSpacing: -0.5, minHeight: 44 }} accessibilityRole="header">Ajustes</Text>

      <SettingsGroup title="Pagos automáticos">
        <SettingRow
          icon="phone"
          label="Leer pagos de Google Wallet"
          sublabel={!walletAvailable ? (Platform.OS === 'android' ? 'Necesita la versión instalada de la app' : 'Solo disponible en Android') : s.wallet_enabled && !walletPermission ? 'Falta el permiso de notificaciones' : undefined}
          right={<Switch label="Leer pagos de Google Wallet" value={s.wallet_enabled} onChange={walletAvailable ? toggleWallet : () => {}} />}
        />
        {s.wallet_enabled && !walletPermission && walletAvailable && (
          <SettingRow icon="warning" label="Dar permiso de notificaciones" onPress={() => Wallet.openPermissionSettings()} />
        )}
        {s.wallet_enabled && walletPermission && walletAvailable && (
          <SettingRow
            icon={walletConnected ? 'check' : 'warning'}
            label="Estado del lector"
            value={walletConnected ? 'Conectado' : 'Desconectado'}
            sublabel={walletConnected ? undefined : 'Toca para reconectar. Si se desconecta a menudo, quita Gastos de las apps en suspensión (Ajustes del móvil › Batería).'}
            onPress={walletConnected ? undefined : reconnectWallet}
          />
        )}
        <SettingRow icon="rules" label="Reglas de comercios" value={s.wallet_mode === 'auto' ? 'Guardar solo' : 'Pedir confirmación'} onPress={() => router.push('/ajustes/pagos')} />
      </SettingsGroup>

      <SettingsGroup title="Preferencias">
        <SettingRow icon="card" label="Saldo inicial" value={formatEuros(s.account.initialBalanceCents)} onPress={() => setSheet('initial')} />
        <SettingRow icon="target" label="Presupuesto mensual" value={budgets?.global ? formatEuros(budgets.global, { decimals: 0 }) : 'Sin límite'} onPress={() => setSheet('budget')} />
        <SettingRow icon="tag" label="Categorías y presupuestos" value={String(cats?.length ?? '')} onPress={() => router.push('/ajustes/categorias')} />
        <SettingRow icon="palette" label="Tema" value={THEME_LABELS[s.theme]} onPress={() => setSheet('theme')} />
        <SettingRow icon="bell" label="Recordatorio diario" right={<Switch label="Recordatorio diario" value={s.reminder_enabled} onChange={toggleReminder} />} />
        {s.reminder_enabled && <SettingRow icon="calendar" label="Hora del recordatorio" value={s.reminder_time} onPress={pickReminderTime} />}
      </SettingsGroup>

      <SettingsGroup title="Datos">
        <SettingRow
          icon="upload"
          label={busy === 'backup' ? 'Creando copia…' : 'Crear copia de seguridad'}
          value={lastBackupLabel(s.last_backup_at)}
          onPress={() => run('backup', createAndShareBackup)}
        />
        <SettingRow icon="download" label="Importar copia de seguridad" onPress={() => run('import', () => chooseBackupToImport())} />
        <SettingRow icon="file" label="Copias automáticas" sublabel="Lo que había antes de cada importación" onPress={openSafetyCopies} />
        <SettingRow icon="sheet" label={busy === 'csv' ? 'Exportando…' : 'Exportar a CSV'} onPress={() => run('csv', exportCsv)} />
        <SettingRow icon="lock" label="Bloqueo con Face ID o huella" right={<Switch label="Bloqueo con Face ID o huella" value={s.lock_enabled} onChange={toggleLock} />} />
      </SettingsGroup>

      <AmountSheet
        visible={sheet === 'initial'}
        title="Saldo inicial"
        value={s.account.initialBalanceCents}
        allowEmpty
        hint="Lo que tenías al empezar a usar la app. Se suma al saldo total."
        onSave={async (v) => {
          setInitialBalance(getDb(), s.account.id, v ?? 0);
          await invalidateAll();
        }}
        onClose={() => setSheet(null)}
      />
      <AmountSheet
        visible={sheet === 'budget'}
        title="Presupuesto mensual"
        value={budgets?.global ?? null}
        allowEmpty
        hint="Límite de gasto total cada mes. Déjalo vacío para no tener límite. Se aplica desde este mes; los anteriores conservan el suyo."
        onSave={async (v) => {
          setBudget(getDb(), null, v ?? 0, monthStart);
          await invalidateAll();
        }}
        onClose={() => setSheet(null)}
      />
      <ChoiceSheet<ThemeName>
        visible={sheet === 'theme'}
        title="Tema"
        value={s.theme}
        options={(Object.keys(THEME_LABELS) as ThemeName[]).map((k) => ({ value: k, label: THEME_LABELS[k] }))}
        onChange={async (v) => {
          setTheme(v);
          await set('theme', v);
        }}
        onClose={() => setSheet(null)}
      />
      <ChoiceSheet<string>
        visible={sheet === 'safety'}
        title="Copias automáticas"
        value={null}
        options={safetyCopies.map((c) => ({ value: c.name, label: longDateTime(c.createdAt, now()), sublabel: 'Antes de importar' }))}
        onChange={actOnSafetyCopy}
        onClose={() => setSheet(null)}
      />
      {picker.element}
    </Screen>
  );
}
