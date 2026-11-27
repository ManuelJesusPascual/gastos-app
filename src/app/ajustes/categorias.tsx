import { useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { getDb } from '@/db/client';
import type { Category, Kind } from '@/db/schema';
import { effectiveBudget } from '@/domain/budgets';
import { monthRange, ymOf } from '@/domain/dates';
import { centsToInput, formatEuros, parseAmount } from '@/domain/money';
import { now } from '@/lib/clock';
import { goBack } from '@/lib/nav';
import { invalidateAll } from '@/queries/client';
import { useCategories, useCategoryBudgets } from '@/queries/hooks';
import { setBudget } from '@/repos/budgets';
import { CATEGORY_NAME_MAX, createCategory, updateCategory } from '@/repos/categories';
import { Button, IconButton } from '@/ui/Button';
import { CategoryIcon } from '@/ui/CategoryIcon';
import { CATEGORY_ICONS, Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { SettingsGroup } from '@/ui/Settings';
import { ModalSheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { CATEGORY_COLORS, FONT } from '@/ui/theme';
import { useTheme } from '@/ui/useTheme';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'expense', label: 'Gastos' },
  { value: 'income', label: 'Ingresos' },
];

type Editing = { category: Category | null; kind: Kind };

export default function Categorias() {
  const t = useTheme();
  const [kind, setKind] = useState<Kind>('expense');
  const { data: cats } = useCategories(kind);
  const { data: withArchived } = useCategories(kind, true);
  const archived = withArchived?.filter((c) => c.archived) ?? [];
  const { data: budgets } = useCategoryBudgets(ymOf(now()));
  const [editing, setEditing] = useState<Editing | null>(null);

  const budgetOf = (id: string) => (budgets ? effectiveBudget(budgets.rows, id, budgets.end) : null);

  return (
    <Screen withTabBar={false} gap={18}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton icon="chevronLeft" label="Volver" onPress={() => goBack()} />
        <Text size={24} weight="extrabold" accessibilityRole="header">Categorías</Text>
      </View>
      <Segmented label="Tipo" options={KINDS} value={kind} onChange={setKind} />
      <SettingsGroup>
        {cats?.map((c) => {
          const b = kind === 'expense' ? budgetOf(c.id) : null;
          return (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={`${c.name}${b ? `, presupuesto ${formatEuros(b, { decimals: 0 })}` : ''}`}
              onPress={() => setEditing({ category: c, kind })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 }}
            >
              <CategoryIcon icon={c.icon} color={c.color} size={40} />
              <Text size={15} style={{ flex: 1 }}>{c.name}</Text>
              {kind === 'expense' && <Text size={14} color={t.muted}>{b ? formatEuros(b, { decimals: 0 }) : 'Sin límite'}</Text>}
              <Icon name="chevronRight" size={16} color={t.muted} strokeWidth={2} />
            </Pressable>
          );
        })}
      </SettingsGroup>
      <Button label="Nueva categoría" variant="outline" height={48} onPress={() => setEditing({ category: null, kind })} />
      {archived.length > 0 && (
        <SettingsGroup title="Archivadas">
          {archived.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={`${c.name}, archivada`}
              onPress={() => setEditing({ category: c, kind })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, opacity: 0.6 }}
            >
              <CategoryIcon icon={c.icon} color={c.color} size={40} />
              <Text size={15} style={{ flex: 1 }}>{c.name}</Text>
              <Icon name="chevronRight" size={16} color={t.muted} strokeWidth={2} />
            </Pressable>
          ))}
        </SettingsGroup>
      )}
      {kind === 'expense' && (
        <Text size={13} color={t.muted}>
          El presupuesto de una categoría avisa al llegar al 80 % y se marca en naranja al superarlo. Un cambio se aplica desde este mes; los anteriores conservan su límite.
        </Text>
      )}
      {editing && (
        <CategoryEditor
          key={editing.category?.id ?? 'nueva'}
          editing={editing}
          budget={editing.category ? budgetOf(editing.category.id) : null}
          onClose={() => setEditing(null)}
        />
      )}
    </Screen>
  );
}

function CategoryEditor({ editing, budget, onClose }: { editing: Editing; budget: number | null; onClose: () => void }) {
  const t = useTheme();
  const [name, setName] = useState(editing.category?.name ?? '');
  const [icon, setIcon] = useState(editing.category?.icon ?? 'dots');
  const [color, setColor] = useState(editing.category?.color ?? 'green');
  const [budgetText, setBudgetText] = useState(budget ? centsToInput(budget) : '');
  const [saving, setSaving] = useState(false);

  const isExpense = editing.kind === 'expense';
  const isArchived = !!editing.category?.archived;
  const budgetCents = budgetText.trim() === '' ? 0 : parseAmount(budgetText);
  const valid = name.trim().length > 0 && budgetCents !== null;

  /** Una sola escritura a la vez: una segunda pulsación no crea otra categoría. Los errores se muestran. */
  const write = async (fn: () => void) => {
    if (saving) return;
    setSaving(true);
    try {
      fn();
      await invalidateAll();
      onClose();
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  const save = () =>
    write(() => {
      const db = getDb();
      let id = editing.category?.id;
      if (id) updateCategory(db, id, { name, icon, color });
      else id = createCategory(db, { name, kind: editing.kind, icon, color });
      if (isExpense && (budgetCents ?? 0) !== (budget ?? 0)) setBudget(db, id, budgetCents ?? 0, monthRange(ymOf(now())).start);
    });

  const archive = () => {
    Alert.alert('Archivar categoría', `«${editing.category!.name}» dejará de aparecer al anotar. Sus movimientos se conservan.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Archivar', style: 'destructive', onPress: () => write(() => updateCategory(getDb(), editing.category!.id, { archived: true })) },
    ]);
  };

  const unarchive = () => write(() => updateCategory(getDb(), editing.category!.id, { archived: false }));

  return (
    <ModalSheet
      visible
      title={editing.category ? 'Editar categoría' : 'Nueva categoría'}
      onClose={onClose}
      top={120}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {editing.category && !isArchived && <Button label="Archivar" variant="danger" onPress={archive} disabled={saving} style={{ flex: 1 }} />}
          {isArchived && <Button label="Desarchivar" variant="outline" onPress={unarchive} disabled={saving} style={{ flex: 1 }} />}
          <Button label="Guardar" onPress={save} disabled={!valid} loading={saving} style={{ flex: 1 }} />
        </View>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <CategoryIcon icon={icon} color={color} size={56} iconSize={24} />
          <TextInput
            accessibilityLabel="Nombre"
            value={name}
            onChangeText={setName}
            placeholder="Nombre"
            placeholderTextColor={t.muted}
            maxLength={CATEGORY_NAME_MAX}
            style={{ flex: 1, minWidth: 0, height: 52, borderRadius: 16, backgroundColor: t.bg, paddingHorizontal: 16, fontFamily: FONT.medium, fontSize: 17, color: t.ink }}
          />
        </View>

        <Text size={13} weight="bold">Color</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {Object.entries(CATEGORY_COLORS).map(([key, c]) => (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityLabel={`Color ${key}`}
              accessibilityState={{ checked: key === color }}
              onPress={() => setColor(key)}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.bg, borderWidth: key === color ? 3 : 1, borderColor: key === color ? c.ring : t.line, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: c.fg }} />
            </Pressable>
          ))}
        </View>

        <Text size={13} weight="bold">Icono</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {CATEGORY_ICONS.map((i) => (
            <Pressable
              key={i}
              accessibilityRole="radio"
              accessibilityLabel={`Icono ${i}`}
              accessibilityState={{ checked: i === icon }}
              onPress={() => setIcon(i)}
              style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: i === icon ? t.soft : t.bg, borderWidth: i === icon ? 2 : 0, borderColor: t.primary, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name={i} size={22} color={t.ink} />
            </Pressable>
          ))}
        </View>

        {isExpense && (
          <>
            <Text size={13} weight="bold">Presupuesto mensual</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, borderRadius: 16, backgroundColor: t.bg, paddingHorizontal: 16 }}>
              <TextInput
                accessibilityLabel="Presupuesto mensual de la categoría"
                value={budgetText}
                onChangeText={setBudgetText}
                keyboardType="decimal-pad"
                placeholder="Sin límite"
                placeholderTextColor={t.muted}
                style={{ flex: 1, minWidth: 0, fontFamily: FONT.semibold, fontSize: 17, color: t.ink, padding: 0 }}
              />
              <Text size={17} color={t.muted}>€</Text>
            </View>
            {budgetCents === null && (
              <Text size={13} color={t.negative} accessibilityRole="alert">
                Importe no válido. Escríbelo como 450 o 450,50, o déjalo vacío para no tener límite.
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </ModalSheet>
  );
}
