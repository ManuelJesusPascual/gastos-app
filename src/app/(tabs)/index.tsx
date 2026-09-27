import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { monthTitle, shortDayLabel } from '@/domain/dates';
import { formatEuros, formatSigned } from '@/domain/money';
import type { PeriodKind } from '@/domain/periods';
import { now } from '@/lib/clock';
import { useHome } from '@/queries/hooks';
import { useApp } from '@/store/app';
import { BarChart } from '@/ui/BarChart';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { MonthPicker } from '@/ui/pickers';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { Totals } from '@/ui/Totals';
import { TransactionRow } from '@/ui/TransactionRow';
import { useTheme } from '@/ui/useTheme';

const PERIODS: { value: PeriodKind; label: string }[] = [
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
  { value: 'año', label: 'Año' },
];

const CHART_LABEL: Record<PeriodKind, string> = { semana: 'día', mes: 'semana', año: 'mes' };

export default function Inicio() {
  const t = useTheme();
  const month = useApp((s) => s.month);
  const setMonth = useApp((s) => s.setMonth);
  const period = useApp((s) => s.period);
  const setPeriod = useApp((s) => s.setPeriod);
  const [picker, setPicker] = useState(false);
  const { data } = useHome(month, period);
  const today = now();

  const balance = data?.monthBalance ?? 0;
  const negative = balance < 0;
  const empty = data !== undefined && data.latest.length === 0;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Cambiar mes, ${monthTitle(month)}`}
          onPress={() => setPicker(true)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
        >
          <Text size={20} weight="bold">{monthTitle(month)}</Text>
          <Icon name="chevronDown" size={20} color={t.ink} strokeWidth={2.2} />
        </Pressable>
        <Text size={13} color={t.muted}>{shortDayLabel(today)}</Text>
      </View>

      <View style={{ gap: 8 }}>
        <Text size={12} caps color={t.muted}>Balance del mes</Text>
        <Text
          accessibilityLabel={`Balance del mes: ${formatEuros(balance)}`}
          size={88}
          weight="extrabold"
          color={negative ? t.negative : t.primary}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ letterSpacing: -3.5, lineHeight: 92 }}
        >
          {balance === 0 ? '0' : formatSigned(balance, 0)}
          <Text size={40} weight="semibold" color={negative ? t.negative : t.primary}> €</Text>
        </Text>
        <Text size={14} color={t.muted}>
          Saldo total <Text size={14} weight="bold">{formatEuros(data?.totalBalance ?? 0)}</Text>
        </Text>
      </View>

      {!!data?.pendingCaptures && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/ajustes/pagos')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.expenseSoft, borderRadius: 18, paddingHorizontal: 16, minHeight: 52 }}
        >
          <Icon name="phone" size={20} color={t.negative} />
          <Text size={14} weight="semibold" style={{ flex: 1 }}>
            {data.pendingCaptures === 1 ? '1 pago de Google Wallet por revisar' : `${data.pendingCaptures} pagos de Google Wallet por revisar`}
          </Text>
          <Icon name="chevronRight" size={16} color={t.muted} />
        </Pressable>
      )}

      <View style={{ gap: 12 }}>
        <Segmented label="Periodo" options={PERIODS} value={period} onChange={setPeriod} />
        <View style={{ backgroundColor: t.surface, borderRadius: 24, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 12, gap: 14 }}>
          <Totals income={data?.periodIncome ?? 0} expense={data?.periodExpense ?? 0} />
          <BarChart bars={data?.bars ?? []} label={`Ingresos y gastos por ${CHART_LABEL[period]}`} />
        </View>
      </View>

      <View>
        <SectionHeader
          title="Diario"
          right={
            <Pressable accessibilityRole="link" onPress={() => router.navigate('/movimientos')} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text size={13} weight="semibold" color={t.primary}>Ver todo</Text>
            </Pressable>
          }
        />
        {empty ? (
          <View style={{ paddingTop: 18, gap: 12 }}>
            <Text size={14} color={t.muted}>Todavía no has anotado nada.</Text>
            <Button label="Anota tu primer movimiento" onPress={() => router.push('/nuevo')} />
          </View>
        ) : (
          data?.latest.map((tx, i) => (
            <TransactionRow key={tx.id} tx={tx} leading="date" now={today} last={i === data.latest.length - 1} onPress={() => router.push(`/movimiento/${tx.id}`)} />
          ))
        )}
      </View>

      <MonthPicker visible={picker} value={month} onChange={setMonth} onClose={() => setPicker(false)} />
    </Screen>
  );
}
