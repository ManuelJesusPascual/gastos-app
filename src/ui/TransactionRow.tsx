import { Pressable, View } from 'react-native';
import { relativeDay } from '@/domain/dates';
import { formatSigned } from '@/domain/money';
import type { TransactionView } from '@/repos/transactions';
import { CategoryIcon } from './CategoryIcon';
import { Icon } from './Icon';
import { Text } from './Text';
import { useTheme } from './useTheme';

export function transactionTitle(t: Pick<TransactionView, 'concept' | 'categoryName'>) {
  return t.concept || t.categoryName;
}

/**
 * Fila de movimiento. `leading="date"` es la del Inicio (fecha a la izquierda);
 * `leading="icon"`, la de Movimientos (icono de categoría).
 */
export function TransactionRow({ tx, leading, now, onPress, last }: { tx: TransactionView; leading: 'date' | 'icon'; now: Date; onPress: () => void; last?: boolean }) {
  const t = useTheme();
  const income = tx.kind === 'income';
  const amount = formatSigned(income ? tx.amountCents : -tx.amountCents);
  const title = transactionTitle(tx);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${tx.categoryName}, ${income ? 'ingreso' : 'gasto'} de ${amount} euros`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 56,
        paddingVertical: leading === 'icon' ? 10 : 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: t.line,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {leading === 'date' ? (
        <Text size={12} color={t.muted} style={{ width: 50 }}>
          {relativeDay(tx.occurredAt, now)}
        </Text>
      ) : (
        <CategoryIcon icon={tx.categoryIcon} color={tx.categoryColor} />
      )}
      <View style={{ flex: 1, gap: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text size={16} weight="medium" numberOfLines={1} style={{ flexShrink: 1 }}>
            {title}
          </Text>
          {tx.source === 'wallet' && <Icon name="phone" size={14} color={t.muted} />}
        </View>
        <Text size={12} color={t.muted} numberOfLines={1}>
          {tx.categoryName}
        </Text>
      </View>
      <Text size={leading === 'date' ? 17 : 16} weight="bold" color={income ? t.income : t.ink}>
        {amount}
      </Text>
    </Pressable>
  );
}
