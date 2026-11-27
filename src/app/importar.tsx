import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { fromLocalIso, MONTHS_SHORT } from '@/domain/dates';
import { goBack } from '@/lib/nav';
import { logError } from '@/lib/log';
import { invalidateAll } from '@/queries/client';
import { getDb } from '@/db/client';
import { getSettings } from '@/repos/settings';
import { catchUp } from '@/services/actions';
import { restoreBackup } from '@/services/files';
import { chooseBackupToImport } from '@/services/importFlow';
import { useApp } from '@/store/app';
import { useImport } from '@/store/importing';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { SectionHeader } from '@/ui/SectionHeader';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/useTheme';

const monthYear = (iso: string | null) => {
  if (!iso) return '—';
  const d = fromLocalIso(iso);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
};

const dateTime = (iso: string) => {
  const d = fromLocalIso(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Panel de confirmación de Importar copia de seguridad. */
export default function Importar() {
  const t = useTheme();
  const pending = useImport((s) => s.pending);
  const [busy, setBusy] = useState(false);

  const close = () => {
    useImport.getState().set(null);
    goBack();
  };

  if (!pending) {
    return (
      <Sheet title="Importar copia" onClose={() => goBack()} top={400}>
        <View style={{ padding: 20, gap: 16 }}>
          <Text size={15} color={t.muted}>Elige el archivo .json de una copia hecha antes.</Text>
          <Button label="Elegir archivo" onPress={() => chooseBackupToImport({ replace: true })} />
        </View>
      </Sheet>
    );
  }

  const { summary, backup, name } = pending;
  const rows: [string, string][] = [
    ['Movimientos', summary.movements.toLocaleString('es-ES')],
    ['Periodo', summary.firstDate ? `${monthYear(summary.firstDate)} – ${monthYear(summary.lastDate)}` : '—'],
    ['Categorías', String(summary.categories)],
    ['Reglas de comercios', String(summary.merchantRules)],
  ];

  const replace = async () => {
    setBusy(true);
    try {
      await restoreBackup(backup);
      const s = getSettings(getDb());
      useApp.getState().setTheme(s.theme);
      useImport.getState().set(null);
      await invalidateAll();
      router.dismissTo('/');
      useApp.getState().showToast({ message: `Copia importada: ${summary.movements.toLocaleString('es-ES')} movimientos` });
      catchUp().catch(logError('catchUp'));
    } catch (e) {
      setBusy(false);
      Alert.alert('No se pudo importar', `${e instanceof Error ? e.message : String(e)}\n\nNo se ha cambiado ningún dato.`);
    }
  };

  return (
    <Sheet
      title="Importar copia"
      onClose={close}
      top={150}
      footer={
        <View style={{ gap: 10 }}>
          <Button label="Sustituir mis datos" onPress={replace} loading={busy} />
          <Button label="Elegir otro archivo" variant="outline" height={48} disabled={busy} onPress={() => chooseBackupToImport({ replace: true })} />
        </View>
      }
    >
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: t.bg, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 16 }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="file" size={22} color={t.primary} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text size={15} weight="bold" numberOfLines={1}>{name}</Text>
            <Text size={12} color={t.muted}>Creada el {dateTime(backup.createdAt)}</Text>
          </View>
        </View>

        <View>
          <SectionHeader title="Contenido de la copia" />
          {rows.map(([k, v], i) => (
            <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderBottomColor: t.line }}>
              <Text size={14} color={t.muted}>{k}</Text>
              <Text size={15} weight="semibold">{v}</Text>
            </View>
          ))}
        </View>

        <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 12, backgroundColor: t.expenseSoft, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16 }}>
          <Icon name="warning" size={20} color={t.negative} strokeWidth={2} />
          <Text size={14} style={{ flex: 1, lineHeight: 20 }}>
            Se sustituirán todos tus datos actuales. Antes se guarda una copia automática de lo que tienes ahora: puedes volver a ella en Ajustes › Copias automáticas.
          </Text>
        </View>
      </ScrollView>
    </Sheet>
  );
}
