import { Pressable, View } from 'react-native';
import { useTheme } from './useTheme';

/** Interruptor del diseño (52×32). */
export function Switch({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      hitSlop={6}
      style={{ width: 52, height: 32, borderRadius: 16, backgroundColor: value ? t.primary : t.line, justifyContent: 'center' }}
    >
      <View
        style={{
          position: 'absolute', left: value ? 23 : 3, width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF',
          shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2,
        }}
      />
    </Pressable>
  );
}
