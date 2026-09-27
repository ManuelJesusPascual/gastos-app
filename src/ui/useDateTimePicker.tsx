import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Button } from './Button';
import { ModalSheet } from './Sheet';

type Mode = 'date' | 'time';
type Request = { mode: Mode; value: Date; onPick: (d: Date) => void; maximumDate?: Date };

/**
 * Selector de fecha u hora del sistema. En Android abre el diálogo nativo;
 * en iPhone, la rueda dentro de un panel. Devuelve `open` y el elemento a renderizar.
 */
export function useDateTimePicker() {
  const [req, setReq] = useState<Request | null>(null);
  const [draft, setDraft] = useState(new Date());

  const open = (r: Request) => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        mode: r.mode,
        value: r.value,
        is24Hour: true,
        maximumDate: r.maximumDate,
        onChange: (e, d) => {
          if (e.type === 'set' && d) r.onPick(d);
        },
      });
      return;
    }
    setDraft(r.value);
    setReq(r);
  };

  const element =
    Platform.OS === 'android' || !req ? null : (
      <ModalSheet
        visible
        title={req.mode === 'date' ? 'Fecha' : 'Hora'}
        onClose={() => setReq(null)}
        top={360}
        footer={<Button label="Aceptar" onPress={() => { req.onPick(draft); setReq(null); }} />}
      >
        <View style={{ alignItems: 'center' }}>
          <DateTimePicker mode={req.mode} value={draft} display="spinner" locale="es-ES" maximumDate={req.maximumDate} onChange={(_, d) => d && setDraft(d)} />
        </View>
      </ModalSheet>
    );

  return { open, element };
}
