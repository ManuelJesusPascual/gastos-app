import { View } from 'react-native';
import { formatEuros, type Cents } from '@/domain/money';
import { Text } from './Text';
import { useTheme } from './useTheme';

/** Las dos tarjetas de Ingresos y Gastos. */
export function Totals({ income, expense, signed }: { income: Cents; expense: Cents; signed?: boolean }) {
  const t = useTheme();
  const tile = (label: string, value: string, bg: string, dot: string) => (
    <View style={{ flex: 1, backgroundColor: bg, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: dot }} />
        <Text size={12} color={t.muted}>{label}</Text>
      </View>
      <Text size={18} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {tile('Ingresos', signed ? formatEuros(income, { sign: 'always' }) : formatEuros(income), t.incomeSoft, t.income)}
      {tile('Gastos', signed ? formatEuros(-expense) : formatEuros(expense), t.expenseSoft, t.expense)}
    </View>
  );
}
