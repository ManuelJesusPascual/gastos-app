import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import * as Wallet from '@modules/wallet-listener';
import { getDb } from '@/db/client';
import { longDateTime } from '@/domain/dates';
import { formatEuros } from '@/domain/money';
import { parseWalletNotification } from '@/domain/walletParser';
import { now } from '@/lib/clock';
import { goBack } from '@/lib/nav';
import { invalidateAll } from '@/queries/client';
import { useCategories, useSettings, useWalletData } from '@/queries/hooks';
import { deleteRule, updateRule, type MerchantRuleView } from '@/repos/captures';
import { setSetting } from '@/repos/settings';
import { discardCapture } from '@/services/actions';
import { Button, IconButton } from '@/ui/Button';
import { ChoiceSheet } from '@/ui/pickers';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { SettingRow, SettingsGroup } from '@/ui/Settings';
import { Switch } from '@/ui/Switch';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/useTheme';

type Mode = 'auto' | 'confirm';

/** Ajustes › Pagos automáticos: modo, pagos por revisar, reglas de comercios y modo de prueba. */
export default function Pagos() {
  const t = useTheme();
  const { data: s } = useSettings();
  const { data } = useWalletData();
  const { data: expenseCats } = useCategories('expense');
  const [modeSheet, setModeSheet] = useState(false);
  const [rule, setRule] = useState<MerchantRuleView | null>(null);
  const today = now();

  if (!s) return <Screen withTabBar={false}>{null}</Screen>;

  const set = async (k: 'wallet_mode' | 'wallet_test_mode', v: never) => {
    setSetting(getDb(), k, v);
    await invalidateAll();
  };

  return (
    <Screen withTabBar={false} gap={18}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton icon="chevronLeft" label="Volver" onPress={() => goBack()} />
        <Text size={24} weight="extrabold" accessibilityRole="header">Pagos automáticos</Text>
      </View>

      {!Wallet.available && (
        <Text size={14} color={t.muted}>
          La lectura de pagos de Google Wallet solo funciona en Android, con la app instalada (no en Expo Go). Aquí puedes revisar las reglas igualmente.
        </Text>
      )}

      <SettingsGroup>
        <SettingRow icon="check" label="Con regla segura" value={s.wallet_mode === 'auto' ? 'Guardar solo' : 'Pedir confirmación'} onPress={() => setModeSheet(true)} />
        <SettingRow
          icon="file"
          label="Modo de prueba"
          sublabel="Guarda los avisos tal cual para ajustar el lector a tu tarjeta"
          right={<Switch label="Modo de prueba" value={s.wallet_test_mode} onChange={(v) => set('wallet_test_mode', v as never)} />}
        />
      </SettingsGroup>

      {!!data?.pending.length && (
        <View>
          <SectionHeader title="Por revisar" right={String(data.pending.length)} />
          {data.pending.map((c) => (
            <View key={c.id} style={{ paddingVertical: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: t.line }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text size={16} weight="medium">{c.merchant}</Text>
                  <Text size={12} color={t.muted}>{longDateTime(c.capturedAt, today)}</Text>
                </View>
                <Text size={16} weight="bold">{formatEuros(-(c.amountCents ?? 0))}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button label="Descartar" variant="outline" height={44} style={{ flex: 1 }} onPress={() => discardCapture(c.id)} />
                <Button label="Revisar y guardar" height={44} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/nuevo', params: { captureId: c.id } })} />
              </View>
            </View>
          ))}
        </View>
      )}

      <View>
        <SectionHeader title="Reglas de comercios" right={data?.rules.length ? String(data.rules.length) : undefined} />
        {data?.rules.length ? (
          data.rules.map((r) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              accessibilityLabel={`${r.pattern}: ${r.categoryName}${r.autoSave ? ', se guarda solo' : ''}`}
              onPress={() => setRule(r)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: 1, borderBottomColor: t.line }}
            >
              <View style={{ flex: 1 }}>
                <Text size={15} weight="medium" style={{ textTransform: 'capitalize' }}>{r.pattern}</Text>
                <Text size={12} color={t.muted}>
                  {r.categoryName} · {r.autoSave ? 'se guarda solo' : `confirmada ${r.timesConfirmed} ${r.timesConfirmed === 1 ? 'vez' : 'veces'}`}
                </Text>
              </View>
            </Pressable>
          ))
        ) : (
          <Text size={14} color={t.muted} style={{ paddingTop: 12 }}>
            Se aprenden solas: cuando guardas un pago con una categoría dos veces seguidas, los siguientes de ese comercio se guardan solos.
          </Text>
        )}
      </View>

      {s.wallet_test_mode && (
        <View>
          <SectionHeader title="Avisos recibidos" />
          {data?.captures.length ? (
            data.captures.map((c) => {
              const [title, ...rest] = c.rawText.split('\n');
              const parsed = parseWalletNotification(title, rest.join('\n'));
              return (
                <View key={c.id} style={{ paddingVertical: 10, gap: 4, borderBottomWidth: 1, borderBottomColor: t.line }}>
                  <Text size={12} color={t.muted}>
                    {longDateTime(c.capturedAt, today)} ·{' '}
                    {c.source === 'play_services'
                      ? 'Google Play Services (solo diagnóstico, no se guarda)'
                      : c.status === 'saved' ? 'guardado' : c.status === 'dismissed' ? 'descartado' : 'pendiente'}
                  </Text>
                  <Text size={14} selectable>{c.rawText}</Text>
                  <Text size={12} weight="semibold" color={parsed ? t.primary : t.negative}>
                    {parsed ? `Leído: ${formatEuros(parsed.amountCents)} en ${parsed.merchant}` : 'No se ha podido leer el importe o el comercio'}
                  </Text>
                </View>
              );
            })
          ) : (
            <Text size={14} color={t.muted} style={{ paddingTop: 12 }}>Aún no ha llegado ningún aviso de Google Wallet.</Text>
          )}
        </View>
      )}

      <ChoiceSheet<Mode>
        visible={modeSheet}
        title="Con regla segura"
        value={s.wallet_mode}
        options={[
          { value: 'auto', label: 'Guardar solo', sublabel: 'Aparece un aviso con «Deshacer»' },
          { value: 'confirm', label: 'Pedir confirmación', sublabel: 'El aviso abre el panel ya relleno' },
        ]}
        onChange={(v) => set('wallet_mode', v as never)}
        onClose={() => setModeSheet(false)}
      />
      <ChoiceSheet<string>
        visible={!!rule}
        title={rule ? `Categoría de «${rule.pattern}»` : ''}
        value={rule?.categoryId ?? null}
        options={[...(expenseCats ?? []).map((c) => ({ value: c.id, label: c.name })), { value: '__delete', label: 'Eliminar regla' }]}
        onChange={async (v) => {
          if (!rule) return;
          if (v === '__delete') {
            Alert.alert('Eliminar regla', `Los próximos pagos en «${rule.pattern}» pedirán confirmación.`, [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Eliminar', style: 'destructive', onPress: async () => { deleteRule(getDb(), rule.id); await invalidateAll(); } },
            ]);
          } else {
            updateRule(getDb(), rule.id, { categoryId: v });
            await invalidateAll();
          }
        }}
        onClose={() => setRule(null)}
      />
    </Screen>
  );
}
