import { useState } from 'react';
import { View } from 'react-native';
import type { Kind } from '@/db/schema';
import type { BudgetStatus } from '@/domain/budgets';
import { addMonths, monthName, MONTHS, sameYm, ymOf } from '@/domain/dates';
import { formatEuros } from '@/domain/money';
import { useStats } from '@/queries/hooks';
import { useApp } from '@/store/app';
import { IconButton } from '@/ui/Button';
import { Donut } from '@/ui/Donut';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import type { Theme } from '@/ui/theme';
import { useTheme } from '@/ui/useTheme';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'expense', label: 'Gastos' },
  { value: 'income', label: 'Ingresos' },
];

const eur0 = (c: number) => formatEuros(c, { decimals: 0 });

function barColor(t: Theme, status: BudgetStatus, fallback: string) {
  if (status.limit === null) return fallback;
  return status.level === 'over' ? t.negative : status.level === 'warning' ? t.expense : fallback;
}

export default function Estadisticas() {
  const t = useTheme();
  const month = useApp((s) => s.month);
  const setMonth = useApp((s) => s.setMonth);
  const [kind, setKind] = useState<Kind>('expense');
  const { data } = useStats(month, kind);
  const isCurrent = sameYm(month, ymOf(new Date()));
  const prevName = MONTHS[addMonths(month, -1).month];
  const gastos = kind === 'expense';

  let compareNote = '';
  if (data && data.prevTotal > 0) {
    const diff = data.total - data.prevTotal;
    const verb = gastos ? 'Gastaste' : 'Ingresaste';
    compareNote = diff === 0 ? `Igual que en ${prevName}.` : `${verb} ${eur0(Math.abs(diff))} ${diff < 0 ? 'menos' : 'más'} que el mes pasado.`;
  } else if (data) {
    compareNote = `Sin datos de ${prevName} para comparar.`;
  }
  // Gastar menos o ingresar más es bueno: color principal. Lo contrario, naranja de alerta.
  const good = data?.change == null ? true : gastos ? data.change <= 0 : data.change >= 0;
  const empty = data !== undefined && data.total === 0;

  return (
    <Screen gap={18}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ gap: 2 }}>
          <Text size={12} caps color={t.muted}>Informe · {month.year}</Text>
          <Text size={30} weight="extrabold" style={{ letterSpacing: -0.5 }} accessibilityRole="header">{monthName(month)}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <IconButton icon="chevronLeft" label="Mes anterior" onPress={() => setMonth(addMonths(month, -1))} />
          {!isCurrent && <IconButton icon="chevronRight" label="Mes siguiente" onPress={() => setMonth(addMonths(month, 1))} />}
        </View>
      </View>

      <Segmented label="Tipo" options={KINDS} value={kind} onChange={setKind} />

      <View style={{ backgroundColor: t.surface, borderRadius: 24, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        <Donut
          values={data?.rows.map((r) => r.total) ?? []}
          colors={t.chart}
          centerLabel="Total"
          centerValue={eur0(data?.total ?? 0)}
          label={`${gastos ? 'Gastos' : 'Ingresos'} por categoría`}
        />
        <View style={{ flex: 1, gap: 6 }}>
          {empty ? (
            <Text size={15} weight="semibold">Sin datos para este mes</Text>
          ) : (
            <>
              <Text size={13} color={t.muted}>Frente a {prevName}</Text>
              <Text size={34} weight="extrabold" color={good ? t.primary : t.negative} style={{ letterSpacing: -1 }} numberOfLines={1} adjustsFontSizeToFit>
                {data?.change == null ? '—' : `${data.change > 0 ? '+' : data.change < 0 ? '−' : ''}${Math.abs(data.change)} %`}
              </Text>
              <Text size={13} color={t.muted}>{compareNote}</Text>
            </>
          )}
        </View>
      </View>

      {data?.global && (
        <View style={{ gap: 8, paddingHorizontal: 2 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text size={13} color={t.muted}>Presupuesto mensual</Text>
            <Text size={13} weight="bold">{eur0(data.global.spent)} de {eur0(data.global.limit!)}</Text>
          </View>
          <ProgressBar percent={data.global.percent} color={barColor(t, data.global, t.primary)} height={10} />
        </View>
      )}

      {!empty && (
        <View>
          <SectionHeader title="Por categoría" right={gastos ? 'Gastado / presupuesto' : '% del total'} />
          {data?.rows.map((r) => {
            const color = t.chart[r.colorIndex % t.chart.length];
            const sub = r.status.limit ? `de ${eur0(r.status.limit)}` : `${r.status.percent} %`;
            return (
              <View key={r.key} style={{ gap: 6, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: t.line }} accessible accessibilityLabel={`${r.name}: ${eur0(r.total)} ${sub}`}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: color }} />
                  <Text size={15} weight="medium" style={{ flex: 1 }} numberOfLines={1}>{r.name}</Text>
                  <Text size={12} color={r.status.level === 'ok' ? t.muted : t.negative}>{sub}</Text>
                  <Text size={15} weight="bold" style={{ minWidth: 76, textAlign: 'right' }}>{eur0(r.total)}</Text>
                </View>
                <ProgressBar percent={r.status.percent} color={barColor(t, r.status, color)} />
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
