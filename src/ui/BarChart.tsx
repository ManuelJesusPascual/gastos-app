import { View } from 'react-native';
import { barHeights, type BarValue } from '@/domain/periods';
import { Text } from './Text';
import { useTheme } from './useTheme';

/** Barras de ingresos y gastos por día, semana o mes. La altura es proporcional al valor más alto. */
export function BarChart({ bars, label, height = 112 }: { bars: BarValue[]; label: string; height?: number }) {
  const t = useTheme();
  const maxPx = height - 24;
  const h = barHeights(bars, maxPx);
  const w = bars.length <= 5 ? 18 : bars.length <= 7 ? 12 : 10;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height, paddingHorizontal: 4 }}
    >
      {bars.map((b, i) => (
        <View key={i} style={{ alignItems: 'center', gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: maxPx }}>
            <View style={{ width: w, height: h[i].income, borderRadius: 4, backgroundColor: t.income }} />
            <View style={{ width: w, height: h[i].expense, borderRadius: 4, backgroundColor: t.expense }} />
          </View>
          <Text size={11} weight={b.current ? 'bold' : 'regular'} color={b.current ? t.ink : t.muted} maxFontSizeMultiplier={1.2}>
            {b.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
