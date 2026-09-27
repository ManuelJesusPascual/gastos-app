import { View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { donutArcs } from '@/domain/stats';
import { Text } from './Text';
import { useTheme } from './useTheme';

const R = 70;
const C = 2 * Math.PI * R;

/** Anillo por categoría con el total en el centro. Sin datos se ve gris. */
export function Donut({
  values,
  colors,
  centerLabel,
  centerValue,
  label,
  size = 150,
}: {
  values: number[];
  colors: string[];
  centerLabel: string;
  centerValue: string;
  label: string;
  size?: number;
}) {
  const t = useTheme();
  const arcs = donutArcs(values, C);
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={size} height={size} viewBox="0 0 180 180">
        <G transform="rotate(-90 90 90)" fill="none" strokeWidth={24}>
          <Circle cx={90} cy={90} r={R} stroke={t.soft} />
          {arcs.map((a, i) =>
            a.dash > 0 ? (
              <Circle key={i} cx={90} cy={90} r={R} stroke={colors[i % colors.length]} strokeDasharray={`${a.dash} ${C}`} strokeDashoffset={a.offset} />
            ) : null,
          )}
        </G>
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text size={11} color={t.muted}>
          {centerLabel}
        </Text>
        <Text size={20} weight="extrabold" numberOfLines={1} adjustsFontSizeToFit style={{ maxWidth: size * 0.62 }}>
          {centerValue}
        </Text>
      </View>
    </View>
  );
}
