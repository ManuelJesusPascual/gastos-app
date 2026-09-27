import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from './Icon';
import { useTheme } from './useTheme';

const TABS: Record<string, { icon: IconName; label: string }> = {
  index: { icon: 'home', label: 'Inicio' },
  movimientos: { icon: 'list', label: 'Movimientos' },
  estadisticas: { icon: 'pie', label: 'Estadísticas' },
  ajustes: { icon: 'gear', label: 'Ajustes' },
};

/** Barra flotante: cuatro pestañas y el botón + en el centro, que abre Nuevo movimiento. */
export function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const items = state.routes.filter((r) => TABS[r.name]);

  const tab = (routeName: string) => {
    const route = state.routes.find((r) => r.name === routeName)!;
    const focused = state.routes[state.index]?.name === routeName;
    const cfg = TABS[routeName];
    return (
      <Pressable
        key={routeName}
        accessibilityRole="tab"
        accessibilityLabel={cfg.label}
        accessibilityState={{ selected: focused }}
        onPress={() => {
          const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
        }}
        style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? t.soft : 'transparent' }}
      >
        <Icon name={cfg.icon} size={22} color={focused ? t.primary : t.muted} strokeWidth={focused ? 2 : 1.8} />
      </Pressable>
    );
  };

  const names = items.map((r) => r.name);
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Navegación principal"
      style={{
        position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 16, height: 68, borderRadius: 34, backgroundColor: t.surface,
        flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingHorizontal: 8,
        shadowColor: '#141816', shadowOpacity: 0.14, shadowRadius: 28, shadowOffset: { width: 0, height: 10 }, elevation: 12,
      }}
    >
      {names.slice(0, 2).map(tab)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Añadir movimiento"
        onPress={() => router.push('/nuevo')}
        style={({ pressed }) => ({ width: 56, height: 48, borderRadius: 24, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}
      >
        <Icon name="plus" size={24} color={t.onPrimary} strokeWidth={2.4} />
      </Pressable>
      {names.slice(2).map(tab)}
    </View>
  );
}

/** Espacio que hay que dejar al final de las pantallas con barra flotante. */
export const TAB_BAR_SPACE = 120;
