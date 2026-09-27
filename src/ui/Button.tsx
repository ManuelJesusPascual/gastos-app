import { ActivityIndicator, Pressable, type ViewStyle } from 'react-native';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { useTheme } from './useTheme';

type Variant = 'primary' | 'outline' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
  height = 56,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  height?: number;
}) {
  const t = useTheme();
  const primary = variant === 'primary';
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height,
          borderRadius: height >= 56 ? 20 : 16,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 16,
          backgroundColor: primary ? t.primary : 'transparent',
          borderWidth: primary ? 0 : 1.5,
          borderColor: t.line,
          opacity: off ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? t.onPrimary : t.ink} />
      ) : (
        <Text size={height >= 56 ? 16 : 15} weight={height >= 56 ? 'bold' : 'semibold'} color={primary ? t.onPrimary : variant === 'danger' ? t.negative : t.ink}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** Botón redondo de 44 px con solo icono (con etiqueta para lectores de pantalla). */
export function IconButton({ icon, label, onPress, background, size = 44 }: { icon: IconName; label: string; onPress: () => void; background?: string; size?: number }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: background ?? t.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={20} color={t.ink} strokeWidth={2} />
    </Pressable>
  );
}
