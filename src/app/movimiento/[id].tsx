import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { longDateTime, MONTHS } from '@/domain/dates';
import { formatEuros, formatNumber } from '@/domain/money';
import { RULE_LABELS, type RecurrenceRule } from '@/domain/recurrence';
import { now } from '@/lib/clock';
import { goBack } from '@/lib/nav';
import { useTransactionDetail } from '@/queries/hooks';
import { changeRepeat, deleteWithUndo } from '@/services/actions';
import { Button, IconButton } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { ChoiceSheet } from '@/ui/pickers';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { SettingRow, SettingsGroup } from '@/ui/Settings';
import { Text } from '@/ui/Text';
import { transactionTitle } from '@/ui/TransactionRow';
import { useTheme } from '@/ui/useTheme';

type RepeatValue = RecurrenceRule | 'none';

export default function Detalle() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading } = useTransactionDetail(id);
  const [repeatSheet, setRepeatSheet] = useState(false);

  if (isLoading) return <Screen withTabBar={false}>{null}</Screen>;
  if (!data) {
    return (
      <Screen withTabBar={false}>
        <IconButton icon="chevronLeft" label="Volver" onPress={() => goBack()} />
        <Text size={16} weight="semibold">Este movimiento ya no existe.</Text>
      </Screen>
    );
  }

  const { tx, status } = data;
  const income = tx.kind === 'income';
  const monthOfTx = MONTHS[Number(tx.occurredAt.slice(5, 7)) - 1];
  const barColor = status.level === 'over' ? t.negative : status.level === 'warning' ? t.expense : t.primary;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Screen withTabBar={false} gap={24} contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton icon="chevronLeft" label="Volver" onPress={() => goBack()} />
          <Text size={16} weight="bold">Movimiento</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={{ alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: income ? t.incomeSoft : t.expenseSoft }}>
            <Icon name={tx.categoryIcon} size={16} color={income ? t.income : t.negative} strokeWidth={2} />
            <Text size={13} weight="bold" color={income ? t.income : t.negative}>
              {income ? 'Ingreso' : 'Gasto'} · {tx.categoryName}
            </Text>
          </View>
          <Text size={30} weight="bold">{transactionTitle(tx)}</Text>
          <Text size={72} weight="extrabold" style={{ letterSpacing: -3, lineHeight: 76 }} numberOfLines={1} adjustsFontSizeToFit color={income ? t.income : t.ink}>
            {income ? '+' : '−'}
            {formatNumber(tx.amountCents)}
            <Text size={36} weight="semibold" color={income ? t.income : t.ink}> €</Text>
          </Text>
        </View>

        <SettingsGroup>
          <SettingRow icon="calendar" label="Fecha" value={longDateTime(tx.occurredAt, now())} />
          <SettingRow icon="phone" label="Origen" value={tx.source === 'wallet' ? 'Google Wallet' : 'A mano'} />
          <SettingRow icon="tag" label="Categoría" value={tx.categoryName} />
          <SettingRow icon="repeat" label="Repetir" value={RULE_LABELS[data.rule ?? 'none']} onPress={() => setRepeatSheet(true)} />
          <SettingRow icon="pencil" label="Nota" value={tx.note ?? '—'} />
        </SettingsGroup>

        {!income && (
          <View style={{ gap: 8, paddingHorizontal: 2 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text size={13} color={t.muted}>{tx.categoryName} en {monthOfTx}</Text>
              <Text size={13} weight="bold">
                {data.limit ? `${formatEuros(data.spent, { decimals: 0 })} de ${formatEuros(data.limit, { decimals: 0 })}` : formatEuros(data.spent)}
              </Text>
            </View>
            {data.limit ? <ProgressBar percent={status.percent} color={barColor} height={10} /> : <Text size={12} color={t.muted}>Sin presupuesto para esta categoría.</Text>}
          </View>
        )}
      </Screen>

      <View style={{ position: 'absolute', left: 22, right: 22, bottom: insets.bottom + 24, flexDirection: 'row', gap: 10 }}>
        <Button
          label="Eliminar"
          variant="danger"
          style={{ flex: 1 }}
          onPress={() => {
            goBack();
            deleteWithUndo(tx.id);
          }}
        />
        <Button label="Editar" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/nuevo', params: { id: tx.id } })} />
      </View>

      <ChoiceSheet<RepeatValue>
        visible={repeatSheet}
        title="Repetir"
        value={data.rule ?? 'none'}
        options={(['none', 'weekly', 'monthly', 'yearly'] as RepeatValue[]).map((v) => ({
          value: v,
          label: RULE_LABELS[v],
          sublabel: v === 'none' ? undefined : 'Se anotará solo, como un movimiento normal',
        }))}
        onChange={(v) => changeRepeat(tx.id, v)}
        onClose={() => setRepeatSheet(false)}
      />
    </View>
  );
}
