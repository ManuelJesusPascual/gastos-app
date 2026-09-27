import type { ReactNode } from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_SPACE } from './FloatingTabBar';
import { useTheme } from './useTheme';

/** Fondo, márgenes del diseño (22 px) y espacio para la barra flotante. */
export function Screen({
  children,
  scroll = true,
  withTabBar = true,
  gap = 22,
  contentContainerStyle,
  ...rest
}: { children: ReactNode; scroll?: boolean; withTabBar?: boolean; gap?: number } & ScrollViewProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const padding = { paddingTop: insets.top + 16, paddingHorizontal: 22, paddingBottom: (withTabBar ? TAB_BAR_SPACE : 34) + insets.bottom, gap };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: t.bg }, padding]}>{children}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={[padding, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      {...rest}
    >
      {children}
    </ScrollView>
  );
}
