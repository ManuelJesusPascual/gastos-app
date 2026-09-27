import { Pressable, View } from 'react-native';
import { Text } from './Text';
import { useTheme } from './useTheme';

type Option<T extends string> = { value: T; label: string };

/** Selector segmentado del diseño (Semana / Mes / Año, Todos / Ingresos / Gastos…). */
export function Segmented<T extends string>({ options, value, onChange, label }: { options: Option<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 4, padding: 4, backgroundColor: t.soft, borderRadius: 16 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              minHeight: 40,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? t.surface : 'transparent',
              ...(on ? { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 } : null),
            }}
          >
            <Text size={14} weight={on ? 'bold' : 'medium'} color={on ? t.ink : t.muted}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
