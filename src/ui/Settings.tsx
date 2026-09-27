import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from './Icon';
import { Text } from './Text';
import { useTheme } from './useTheme';

/** Grupo de ajustes: etiqueta en mayúsculas y tarjeta con filas separadas por líneas. */
export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: 8 }}>
      {title && (
        <Text size={12} weight="bold" caps color={t.muted} style={{ paddingLeft: 4 }} accessibilityRole="header">
          {title}
        </Text>
      )}
      <View style={{ backgroundColor: t.surface, borderRadius: 22, paddingHorizontal: 16 }}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={{ height: 1, backgroundColor: t.line }} />}
            {child}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  icon?: string;
  label: string;
  value?: string;
  onPress?: () => void;
  right?: ReactNode;
  danger?: boolean;
  sublabel?: string;
};

/** Fila de ajuste: icono, texto, valor y flecha (o un control a la derecha). */
export function SettingRow({ icon, label, value, onPress, right, danger, sublabel }: RowProps) {
  const t = useTheme();
  const color = danger ? t.negative : t.ink;
  const content = (
    <>
      {icon && <Icon name={icon} size={20} color={color} />}
      <View style={{ flex: 1, paddingVertical: 8 }}>
        <Text size={15} color={color}>
          {label}
        </Text>
        {sublabel && (
          <Text size={12} color={t.muted}>
            {sublabel}
          </Text>
        )}
      </View>
      {value !== undefined && (
        <Text size={14} color={t.muted} numberOfLines={1} style={{ maxWidth: 160 }}>
          {value}
        </Text>
      )}
      {right}
      {onPress && !right && <Icon name="chevronRight" size={16} color={t.muted} strokeWidth={2} />}
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 56 };
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      style={({ pressed }) => [style, { opacity: pressed ? 0.6 : 1 }]}
    >
      {content}
    </Pressable>
  );
}
