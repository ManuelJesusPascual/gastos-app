import { useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { MONTHS_SHORT, ymOf, type YearMonth } from '@/domain/dates';
import { centsToInput, parseAmount, type Cents } from '@/domain/money';
import { Button, IconButton } from './Button';
import { Icon } from './Icon';
import { ModalSheet } from './Sheet';
import { Text } from './Text';
import { useTheme } from './useTheme';

/** Selector de mes: año con flechas y cuadrícula de 12 meses (los futuros, desactivados). */
export function MonthPicker(props: { visible: boolean; value: YearMonth; onChange: (m: YearMonth) => void; onClose: () => void }) {
  return props.visible ? <MonthPickerBody {...props} /> : null;
}

function MonthPickerBody({ value, onChange, onClose }: { value: YearMonth; onChange: (m: YearMonth) => void; onClose: () => void }) {
  const t = useTheme();
  const [year, setYear] = useState(value.year);
  const today = ymOf(new Date());
  return (
    <ModalSheet visible title="Elegir mes" onClose={onClose} top={300}>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton icon="chevronLeft" label="Año anterior" onPress={() => setYear(year - 1)} background={t.bg} />
          <Text size={20} weight="bold">{year}</Text>
          <IconButton icon="chevronRight" label="Año siguiente" onPress={() => setYear(Math.min(today.year, year + 1))} background={t.bg} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {MONTHS_SHORT.map((m, i) => {
            const future = year > today.year || (year === today.year && i > today.month);
            const on = year === value.year && i === value.month;
            return (
              <Pressable
                key={m}
                disabled={future}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: future }}
                onPress={() => {
                  onChange({ year, month: i });
                  onClose();
                }}
                style={{ width: '31.5%', height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.primary : t.bg, opacity: future ? 0.35 : 1 }}
              >
                <Text size={15} weight={on ? 'bold' : 'medium'} color={on ? t.onPrimary : t.ink}>
                  {m}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </ModalSheet>
  );
}

/** Lista de opciones con marca en la elegida. */
export function ChoiceSheet<T extends string>({
  visible, title, options, value, onChange, onClose,
}: { visible: boolean; title: string; options: { value: T; label: string; sublabel?: string }[]; value: T | null; onChange: (v: T) => void; onClose: () => void }) {
  const t = useTheme();
  return (
    <ModalSheet visible={visible} title={title} onClose={onClose} top={Math.max(160, 520 - options.length * 56)}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40 }}>
        {options.map((o, i) => (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: o.value === value }}
            onPress={() => {
              onChange(o.value);
              onClose();
            }}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, borderTopWidth: i ? 1 : 0, borderTopColor: t.line, gap: 12 }}
          >
            <View style={{ flex: 1 }}>
              <Text size={16} weight={o.value === value ? 'bold' : 'regular'}>{o.label}</Text>
              {o.sublabel && <Text size={12} color={t.muted}>{o.sublabel}</Text>}
            </View>
            {o.value === value && <Icon name="check" size={20} color={t.primary} strokeWidth={2.4} />}
          </Pressable>
        ))}
      </ScrollView>
    </ModalSheet>
  );
}

/** Editor de un importe (saldo inicial, presupuestos). Vacío o 0 = sin valor si allowEmpty. */
type AmountSheetProps = { visible: boolean; title: string; value: Cents | null; onSave: (v: Cents | null) => void; onClose: () => void; allowEmpty?: boolean; hint?: string };

export function AmountSheet(props: AmountSheetProps) {
  return props.visible ? <AmountSheetBody {...props} /> : null;
}

function AmountSheetBody({ title, value, onSave, onClose, allowEmpty, hint }: AmountSheetProps) {
  const t = useTheme();
  const [text, setText] = useState(value ? centsToInput(value) : '');
  const parsed = text.trim() === '' ? null : parseAmount(text);
  const valid = parsed !== null ? true : allowEmpty && text.trim() === '';
  return (
    <ModalSheet
      visible
      title={title}
      onClose={onClose}
      top={280}
      footer={<Button label="Guardar" disabled={!valid} onPress={() => { onSave(parsed); onClose(); }} />}
    >
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, backgroundColor: t.bg, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 18 }}>
          <TextInput
            accessibilityLabel={title}
            autoFocus
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor={t.muted}
            style={{ flex: 1, minWidth: 0, fontFamily: 'BricolageGrotesque_700Bold', fontSize: 36, color: t.ink, padding: 0 }}
          />
          <Text size={24} weight="semibold" color={t.muted}>€</Text>
        </View>
        {hint && <Text size={13} color={t.muted}>{hint}</Text>}
      </View>
    </ModalSheet>
  );
}

/** Editor de un texto corto (nombre de categoría…). */
type TextSheetProps = {
  visible: boolean;
  title: string;
  value: string;
  placeholder?: string;
  maxLength?: number;
  /** Si lanza un error, se muestra y el panel sigue abierto. */
  onSave: (v: string) => void | Promise<void>;
  onClose: () => void;
};

export function TextSheet(props: TextSheetProps) {
  return props.visible ? <TextSheetBody {...props} /> : null;
}

function TextSheetBody({ title, value, placeholder, maxLength = 40, onSave, onClose }: TextSheetProps) {
  const t = useTheme();
  const [text, setText] = useState(value);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(text.trim());
      onClose();
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <ModalSheet
      visible
      title={title}
      onClose={onClose}
      top={300}
      footer={<Button label="Guardar" disabled={!text.trim()} loading={saving} onPress={save} />}
    >
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <TextInput
          accessibilityLabel={title}
          autoFocus
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={t.muted}
          maxLength={maxLength}
          style={{ height: 52, borderRadius: 16, backgroundColor: t.bg, paddingHorizontal: 16, fontFamily: 'BricolageGrotesque_500Medium', fontSize: 17, color: t.ink }}
        />
      </View>
    </ModalSheet>
  );
}
