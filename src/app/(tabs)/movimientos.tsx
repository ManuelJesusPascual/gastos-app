import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Kind } from '@/db/schema';
import { groupDayLabel, monthTitle } from '@/domain/dates';
import { formatEuros } from '@/domain/money';
import { now } from '@/lib/clock';
import { useMovements } from '@/queries/hooks';
import type { TransactionView } from '@/repos/transactions';
import { useApp } from '@/store/app';
import { IconButton } from '@/ui/Button';
import { TAB_BAR_SPACE } from '@/ui/FloatingTabBar';
import { Icon } from '@/ui/Icon';
import { MonthPicker } from '@/ui/pickers';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { Totals } from '@/ui/Totals';
import { TransactionRow } from '@/ui/TransactionRow';
import { useTheme } from '@/ui/useTheme';

type Filter = 'todos' | Kind;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'income', label: 'Ingresos' },
  { value: 'expense', label: 'Gastos' },
];

type Item = { type: 'header'; key: string; label: string; net: number } | { type: 'row'; key: string; tx: TransactionView; last: boolean };

export default function Movimientos() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const month = useApp((s) => s.month);
  const setMonth = useApp((s) => s.setMonth);
  const [filter, setFilter] = useState<Filter>('todos');
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState('');
  const [picker, setPicker] = useState(false);
  const { data } = useMovements(month, filter === 'todos' ? undefined : filter, search);
  const today = now();

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (const g of data?.groups ?? []) {
      out.push({ type: 'header', key: `h-${g.day}`, label: groupDayLabel(g.day, today), net: g.net });
      g.items.forEach((tx, i) => out.push({ type: 'row', key: tx.id, tx, last: i === g.items.length - 1 }));
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const header = (
    <View style={{ gap: 18, paddingBottom: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar mes, ${monthTitle(month)}`} onPress={() => setPicker(true)} style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text size={12} caps color={t.muted}>{monthTitle(month)}</Text>
            <Icon name="chevronDown" size={14} color={t.muted} strokeWidth={2.2} />
          </View>
          <Text size={30} weight="extrabold" style={{ letterSpacing: -0.5 }} accessibilityRole="header">Movimientos</Text>
        </Pressable>
        <IconButton
          icon={searching ? 'close' : 'search'}
          label={searching ? 'Cerrar búsqueda' : 'Buscar'}
          onPress={() => {
            if (searching) setSearch('');
            setSearching(!searching);
          }}
        />
      </View>
      {searching && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 14, borderRadius: 16, backgroundColor: t.surface }}>
          <Icon name="search" size={18} color={t.muted} />
          <TextInput
            autoFocus
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar por concepto o categoría"
            placeholderTextColor={t.muted}
            accessibilityLabel="Buscar por concepto o categoría"
            returnKeyType="search"
            style={{ flex: 1, minWidth: 0, fontFamily: 'BricolageGrotesque_400Regular', fontSize: 15, color: t.ink, padding: 0 }}
          />
        </View>
      )}
      <Segmented label="Filtrar" options={FILTERS} value={filter} onChange={setFilter} />
      <Totals income={data?.totals.income ?? 0} expense={data?.totals.expense ?? 0} signed />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <FlashList
        data={items}
        keyExtractor={(i) => i.key}
        getItemType={(i) => i.type}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: 22, paddingBottom: TAB_BAR_SPACE + insets.bottom }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          data ? (
            <View style={{ paddingVertical: 32, alignItems: 'center', gap: 6 }}>
              <Text size={16} weight="semibold">{search ? 'Sin resultados' : 'Aún no hay movimientos este mes'}</Text>
              {search ? <Text size={14} color={t.muted}>Prueba con otro concepto o categoría.</Text> : null}
            </View>
          ) : null
        }
        renderItem={({ item }) =>
          item.type === 'header' ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', borderBottomWidth: 1.5, borderBottomColor: t.ink, paddingTop: 14, paddingBottom: 6 }}>
              <Text size={12} caps weight="bold">{item.label}</Text>
              <Text size={12} color={t.muted}>{formatEuros(item.net, { sign: 'always' })}</Text>
            </View>
          ) : (
            <TransactionRow tx={item.tx} leading="icon" now={today} last={item.last} onPress={() => router.push(`/movimiento/${item.tx.id}`)} />
          )
        }
      />
      <MonthPicker visible={picker} value={month} onChange={setMonth} onClose={() => setPicker(false)} />
    </View>
  );
}
