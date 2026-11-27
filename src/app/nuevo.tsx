import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { getDb } from '@/db/client';
import type { Kind } from '@/db/schema';
import { dayKey, fromLocalIso, shortDate, toLocalIso } from '@/domain/dates';
import { centsToInput, formatEuros, parseAmount } from '@/domain/money';
import { now } from '@/lib/clock';
import { goBack } from '@/lib/nav';
import { invalidateAll } from '@/queries/client';
import { useCategories } from '@/queries/hooks';
import { findRule, getCapture } from '@/repos/captures';
import { CATEGORY_NAME_MAX, createCategory, mostUsedCategoryId } from '@/repos/categories';
import { findWalletDuplicate, getTransaction } from '@/repos/transactions';
import { saveTransaction } from '@/services/actions';
import { Button } from '@/ui/Button';
import { CategoryIcon } from '@/ui/CategoryIcon';
import { Icon } from '@/ui/Icon';
import { TextSheet } from '@/ui/pickers';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { CATEGORY_COLORS, FONT } from '@/ui/theme';
import { useDateTimePicker } from '@/ui/useDateTimePicker';
import { useTheme } from '@/ui/useTheme';

type Params = { id?: string; captureId?: string };

type Form = { kind: Kind; amount: string; categoryId: string | null; occurredAt: string; concept: string; note: string; missing?: boolean };

/** Estado inicial: editar un movimiento, confirmar un pago de Wallet o uno nuevo con la categoría más usada. */
function initialForm(id?: string, captureId?: string): Form {
  const db = getDb();
  const base: Form = { kind: 'expense', amount: '', categoryId: null, occurredAt: toLocalIso(now()), concept: '', note: '' };
  if (id) {
    const tx = getTransaction(db, id);
    if (!tx) return { ...base, missing: true };
    return { kind: tx.kind, amount: centsToInput(tx.amountCents), categoryId: tx.categoryId, occurredAt: tx.occurredAt, concept: tx.concept ?? '', note: tx.note ?? '' };
  }
  if (captureId) {
    const cap = getCapture(db, captureId);
    if (cap?.amountCents) {
      const rule = cap.merchant ? findRule(db, cap.merchant) : undefined;
      return {
        ...base,
        amount: centsToInput(cap.amountCents),
        concept: cap.merchant ?? '',
        occurredAt: cap.capturedAt,
        categoryId: rule?.categoryId ?? mostUsedCategoryId(db, 'expense'),
      };
    }
  }
  return { ...base, categoryId: mostUsedCategoryId(db, 'expense') };
}

export default function Nuevo() {
  const t = useTheme();
  const { id, captureId } = useLocalSearchParams<Params>();
  const editing = !!id;
  const [init] = useState(() => initialForm(id, captureId));
  const [kind, setKind] = useState<Kind>(init.kind);
  const [amount, setAmount] = useState(init.amount);
  const [categoryId, setCategoryId] = useState<string | null>(init.categoryId);
  const [occurredAt, setOccurredAt] = useState(init.occurredAt);
  const [concept, setConcept] = useState(init.concept);
  const [note, setNote] = useState(init.note);
  const [newCategory, setNewCategory] = useState(false);
  const [saving, setSaving] = useState(false);
  const lastPicked = useRef<Record<Kind, string | null>>({ expense: null, income: null });
  const { data: cats } = useCategories(kind);
  const picker = useDateTimePicker();

  // El movimiento que se quería editar ya no existe (por ejemplo, se borró desde otra pantalla).
  useEffect(() => {
    if (init.missing) goBack();
  }, [init.missing]);

  const switchKind = (k: Kind) => {
    if (k === kind) return;
    lastPicked.current[kind] = categoryId;
    setKind(k);
    setCategoryId(lastPicked.current[k] ?? mostUsedCategoryId(getDb(), k));
  };

  const cents = parseAmount(amount);
  const canSave = cents !== null && cents > 0 && !!categoryId && !saving;
  const gasto = kind === 'expense';

  const doSave = async () => {
    setSaving(true);
    try {
      await saveTransaction({ id, kind, amountCents: cents!, categoryId: categoryId!, occurredAt, concept, note, captureId: editing ? undefined : captureId });
      goBack();
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  const save = () => {
    if (!canSave) return;
    // Aviso de posible duplicado: un gasto a mano igual a un pago ya capturado de Wallet.
    if (!editing && !captureId && gasto) {
      const dup = findWalletDuplicate(getDb(), cents!, dayKey(occurredAt));
      if (dup) {
        Alert.alert(
          '¿Posible duplicado?',
          `Ya se guardó un pago de ${formatEuros(dup.amountCents)} en ${dup.concept ?? dup.categoryName} desde Google Wallet ese día.`,
          [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Guardar igualmente', onPress: doSave },
          ],
        );
        return;
      }
    }
    doSave();
  };

  const pickDate = () => {
    const current = fromLocalIso(occurredAt);
    picker.open({
      mode: 'date',
      value: current,
      maximumDate: new Date(2100, 0, 1),
      onPick: (d) => {
        const n = now();
        const sameDay = d.toDateString() === n.toDateString();
        const time = sameDay && !editing ? n : current;
        setOccurredAt(toLocalIso(new Date(d.getFullYear(), d.getMonth(), d.getDate(), time.getHours(), time.getMinutes(), time.getSeconds())));
      },
    });
  };

  const seg = (on: boolean, bg: string, fg: string) => ({
    flex: 1, height: 48, borderRadius: 16, alignItems: 'center' as const, justifyContent: 'center' as const,
    backgroundColor: on ? bg : t.surface, borderWidth: on ? 0 : 1.5, borderColor: t.line,
  });

  return (
    <Sheet
      title={editing ? 'Editar movimiento' : 'Nuevo movimiento'}
      onClose={() => goBack()}
      footer={<Button label={`Guardar ${gasto ? 'gasto' : 'ingreso'}`} onPress={save} disabled={!canSave} loading={saving} />}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, gap: 18 }}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de movimiento" style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable accessibilityRole="radio" accessibilityLabel="Gasto" accessibilityState={{ checked: gasto }} onPress={() => switchKind('expense')} style={seg(gasto, t.expenseSoft, t.negative)}>
            <Text size={15} weight={gasto ? 'bold' : 'semibold'} color={gasto ? t.negative : t.muted}>↓ Gasto</Text>
          </Pressable>
          <Pressable accessibilityRole="radio" accessibilityLabel="Ingreso" accessibilityState={{ checked: !gasto }} onPress={() => switchKind('income')} style={seg(!gasto, t.incomeSoft, t.income)}>
            <Text size={15} weight={!gasto ? 'bold' : 'semibold'} color={!gasto ? t.income : t.muted}>↑ Ingreso</Text>
          </Pressable>
        </View>

        <View style={{ gap: 6, backgroundColor: t.bg, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 18 }}>
          <Text size={13} color={t.muted}>Importe</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <TextInput
              accessibilityLabel="Importe en euros"
              autoFocus={!editing}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="0,00"
              placeholderTextColor={t.muted}
              returnKeyType="done"
              onSubmitEditing={save}
              style={{ flex: 1, minWidth: 0, fontFamily: FONT.bold, fontSize: 44, letterSpacing: -1, color: t.ink, padding: 0 }}
            />
            <Text size={28} weight="semibold" color={t.muted}>€</Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <Text size={15} weight="bold">Categoría</Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
            {cats?.map((c) => {
              const on = c.id === categoryId;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="radio"
                  accessibilityLabel={c.name}
                  accessibilityState={{ checked: on }}
                  onPress={() => setCategoryId(c.id)}
                  style={{ width: '25%', alignItems: 'center', gap: 6 }}
                >
                  <CategoryIcon icon={c.icon} color={c.color} size={56} iconSize={24} selected={on} />
                  <Text size={12} weight={on ? 'bold' : 'regular'} color={on ? t.ink : t.muted} numberOfLines={1}>{c.name}</Text>
                </Pressable>
              );
            })}
            <Pressable accessibilityRole="button" accessibilityLabel="Nueva categoría" onPress={() => setNewCategory(true)} style={{ width: '25%', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 56, height: 56, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.muted, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={22} color={t.muted} strokeWidth={2} />
              </View>
              <Text size={12} color={t.muted}>Nueva</Text>
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Fecha: ${shortDate(occurredAt, now())}`}
            onPress={pickDate}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: t.bg }}
          >
            <Icon name="calendar" size={18} color={t.muted} />
            <Text size={14} weight="medium">{shortDate(occurredAt, now())}</Text>
          </Pressable>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: t.bg }}>
            <Icon name="tag" size={18} color={t.muted} />
            <TextInput
              accessibilityLabel="Concepto"
              value={concept}
              onChangeText={setConcept}
              placeholder="Concepto"
              placeholderTextColor={t.muted}
              maxLength={60}
              style={{ flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 14, color: t.ink, padding: 0 }}
            />
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: t.bg }}>
          <Icon name="pencil" size={18} color={t.muted} />
          <TextInput
            accessibilityLabel="Nota"
            value={note}
            onChangeText={setNote}
            placeholder="Añadir nota"
            placeholderTextColor={t.muted}
            multiline
            maxLength={300}
            style={{ flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 14, color: t.ink, paddingVertical: 12 }}
          />
        </View>
      </ScrollView>

      <TextSheet
        visible={newCategory}
        title={gasto ? 'Nueva categoría de gasto' : 'Nueva categoría de ingreso'}
        value=""
        placeholder="Nombre"
        maxLength={CATEGORY_NAME_MAX}
        onClose={() => setNewCategory(false)}
        onSave={async (name) => {
          const colors = Object.keys(CATEGORY_COLORS);
          const newId = createCategory(getDb(), { name, kind, icon: 'dots', color: colors[(cats?.length ?? 0) % colors.length] });
          setCategoryId(newId);
          await invalidateAll();
        }}
      />
      {picker.element}
    </Sheet>
  );
}
