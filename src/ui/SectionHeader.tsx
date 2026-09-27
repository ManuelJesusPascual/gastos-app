import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from './Text';
import { useTheme } from './useTheme';

/** Cabecera de sección con la línea gruesa del diseño ("DIARIO", "POR CATEGORÍA"). */
export function SectionHeader({ title, right }: { title: string; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1.5, borderBottomColor: t.ink, minHeight: 32, paddingBottom: 4 }}>
      <Text size={12} weight="bold" caps accessibilityRole="header">{title}</Text>
      {typeof right === 'string' ? <Text size={12} color={t.muted}>{right}</Text> : right}
    </View>
  );
}
