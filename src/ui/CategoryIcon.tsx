import { View } from 'react-native';
import { Icon } from './Icon';
import { categoryColor } from './theme';

/** Cuadro de color con el icono de la categoría. */
export function CategoryIcon({ icon, color, size = 40, iconSize = 20, selected }: { icon: string; color: string; size?: number; iconSize?: number; selected?: boolean }) {
  const c = categoryColor(color);
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size * 0.31, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center',
        borderWidth: selected ? 2.5 : 0, borderColor: c.ring,
      }}
    >
      <Icon name={icon} size={iconSize} color={c.fg} />
    </View>
  );
}
