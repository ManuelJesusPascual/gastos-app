import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import type { TransactionView } from '@/repos/transactions';
import { useApp } from '@/store/app';
import { BarChart } from '@/ui/BarChart';
import { Segmented } from '@/ui/Segmented';
import { Switch } from '@/ui/Switch';
import { THEMES } from '@/ui/theme';
import { Totals } from '@/ui/Totals';
import { TransactionRow } from '@/ui/TransactionRow';

const tx = (over: Partial<TransactionView> = {}): TransactionView => ({
  id: '1',
  accountId: 'a',
  categoryId: 'c',
  kind: 'expense',
  amountCents: 6430,
  occurredAt: '2026-09-27T18:42:00',
  concept: 'Supermercado',
  note: null,
  source: 'manual',
  recurrenceId: null,
  createdAt: '2026-09-27T18:42:00',
  updatedAt: '2026-09-27T18:42:00',
  deletedAt: null,
  categoryName: 'Comida',
  categoryIcon: 'cart',
  categoryColor: 'orange',
  ...over,
});

describe('selector segmentado', () => {
  function Harness() {
    const [v, setV] = useState<'semana' | 'mes' | 'año'>('mes');
    return (
      <Segmented
        label="Periodo"
        value={v}
        onChange={setV}
        options={[
          { value: 'semana', label: 'Semana' },
          { value: 'mes', label: 'Mes' },
          { value: 'año', label: 'Año' },
        ]}
      />
    );
  }

  it('marca la opción elegida y cambia al pulsar', async () => {
    await render(<Harness />);
    expect(screen.getByRole('tab', { name: 'Mes' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Año' }));
    expect(screen.getByRole('tab', { name: 'Año' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Mes' })).not.toBeSelected();
  });
});

describe('fila de movimiento', () => {
  const now = new Date(2026, 8, 27, 20);

  it('gasto con fecha relativa e importe en negativo', async () => {
    const onPress = jest.fn();
    await render(<TransactionRow tx={tx()} leading="date" now={now} onPress={onPress} />);
    expect(screen.getByText('Hoy')).toBeOnTheScreen();
    expect(screen.getByText('−64,30')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /Supermercado, Comida, gasto/ }));
    expect(onPress).toHaveBeenCalled();
  });

  it('ingreso en el color de ingresos y sin concepto usa la categoría', async () => {
    await render(<TransactionRow tx={tx({ kind: 'income', amountCents: 215000, concept: null, categoryName: 'Salario' })} leading="icon" now={now} onPress={() => {}} />);
    const amount = screen.getByText('+2.150,00');
    expect(amount).toHaveStyle({ color: THEMES.salvia.income });
    expect(screen.getAllByText('Salario')).toHaveLength(2);
  });
});

describe('totales y gráfico', () => {
  it('muestra ingresos y gastos del periodo', async () => {
    await render(<Totals income={257000} expense={164000} />);
    expect(screen.getByText('2.570,00 €')).toBeOnTheScreen();
    expect(screen.getByText('1.640,00 €')).toBeOnTheScreen();
  });

  it('el gráfico se anuncia con su etiqueta', async () => {
    await render(
      <BarChart
        label="Ingresos y gastos por semana"
        bars={[
          { label: 'S1', income: 0, expense: 42000, current: false },
          { label: 'S2', income: 257000, expense: 38500, current: true },
        ]}
      />,
    );
    expect(screen.getByRole('image', { name: 'Ingresos y gastos por semana' })).toBeOnTheScreen();
    expect(screen.getByText('S2')).toBeOnTheScreen();
  });
});

describe('tema', () => {
  afterEach(async () => {
    await act(async () => useApp.getState().setTheme('salvia'));
  });

  it('cambiar el tema cambia los colores al instante', async () => {
    useApp.getState().setTheme('lavanda');
    await render(<TransactionRow tx={tx({ kind: 'income' })} leading="icon" now={new Date()} onPress={() => {}} />);
    expect(screen.getByText('+64,30')).toHaveStyle({ color: THEMES.lavanda.income });
  });
});

describe('interruptor', () => {
  it('es accesible y cambia de estado', async () => {
    const onChange = jest.fn();
    await render(<Switch label="Recordatorio diario" value={false} onChange={onChange} />);
    const sw = screen.getByRole('switch', { name: 'Recordatorio diario' });
    expect(sw).not.toBeChecked();
    await fireEvent.press(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
