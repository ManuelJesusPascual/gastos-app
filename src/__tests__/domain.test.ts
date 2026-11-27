import { budgetStatus, effectiveBudget, monthOverMonth } from '@/domain/budgets';
import { toCsv } from '@/domain/csv';
import { addMonths, groupDayLabel, longDateTime, monthRange, relativeDay, toLocalIso, weekStart } from '@/domain/dates';
import { centsToInput, formatEuros, formatSigned, parseAmount } from '@/domain/money';
import { aggregateBuckets, barHeights, periodBuckets } from '@/domain/periods';
import { dueOccurrences, nextOccurrence } from '@/domain/recurrence';
import { donutArcs, donutSlices } from '@/domain/stats';
import { learnRule, merchantKey, parseWalletNotification } from '@/domain/walletParser';

describe('dinero', () => {
  it.each([
    ['64,30', 6430],
    ['64.30', 6430],
    ['1.250,5', 125050],
    ['1,250.50', 125050],
    ['1.250', 125000],
    ['2150', 215000],
    [' 3,2 € ', 320],
    ['0,05', 5],
  ])('parseAmount(%s) = %i', (input, cents) => {
    expect(parseAmount(input)).toBe(cents);
  });

  it.each(['', 'abc', '1,234,5', '12,345', '-5', '1.2.3'])('rechaza %s', (input) => {
    expect(parseAmount(input)).toBeNull();
  });

  it('formatea en euros al estilo español', () => {
    expect(formatEuros(841250)).toBe('8.412,50 €');
    expect(formatEuros(-6430)).toBe('−64,30 €');
    expect(formatEuros(93000, { decimals: 0, sign: 'always' })).toBe('+930 €');
    expect(formatSigned(215000)).toBe('+2.150,00');
    expect(formatSigned(-6430)).toBe('−64,30');
    expect(formatEuros(0)).toBe('0,00 €');
    expect(centsToInput(125050)).toBe('1250,50');
  });
});

describe('fechas', () => {
  const now = new Date(2026, 8, 27, 20, 0); // domingo 27 sep 2026

  it('la semana empieza en lunes', () => {
    expect(toLocalIso(weekStart(now))).toBe('2026-09-21T00:00:00');
    expect(toLocalIso(weekStart(new Date(2026, 8, 21, 9)))).toBe('2026-09-21T00:00:00');
  });

  it('rango de mes semiabierto y cambio de año', () => {
    expect(monthRange({ year: 2026, month: 11 })).toEqual({ start: '2026-12-01T00:00:00', end: '2027-01-01T00:00:00' });
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });

  it('etiquetas relativas', () => {
    expect(relativeDay('2026-09-27T08:00:00', now)).toBe('Hoy');
    expect(relativeDay('2026-09-26T08:00:00', now)).toBe('Ayer');
    expect(relativeDay('2026-09-25T08:00:00', now)).toBe('25 sep');
    expect(groupDayLabel('2026-09-27', now)).toBe('Hoy · dom 27');
    expect(groupDayLabel('2026-09-25', now)).toBe('Vie 25');
    expect(longDateTime('2026-09-27T18:42:00', now)).toBe('Hoy, 27 sep · 18:42');
  });
});

describe('periodos', () => {
  const today = new Date(2026, 8, 27, 12);
  const sep = { year: 2026, month: 8 };

  it('semana: 7 barras de lunes a domingo', () => {
    const p = periodBuckets('semana', sep, today);
    expect(p.buckets.map((b) => b.label)).toEqual(['L', 'M', 'X', 'J', 'V', 'S', 'D']);
    expect(p.range).toEqual({ start: '2026-09-21T00:00:00', end: '2026-09-28T00:00:00' });
    expect(p.currentIndex).toBe(6);
  });

  it('semana de un mes pasado: la última del mes', () => {
    const p = periodBuckets('semana', { year: 2026, month: 1 }, today); // feb 2026 acaba en sábado 28
    expect(p.range.start).toBe('2026-02-23T00:00:00');
    expect(p.currentIndex).toBe(5);
  });

  it('mes: 4 o 5 barras', () => {
    expect(periodBuckets('mes', sep, today).buckets.map((b) => b.label)).toEqual(['S1', 'S2', 'S3', 'S4', 'S5']);
    const feb = periodBuckets('mes', { year: 2026, month: 1 }, today);
    expect(feb.buckets).toHaveLength(4);
    expect(feb.buckets[3].range).toEqual({ start: '2026-02-22T00:00:00', end: '2026-03-01T00:00:00' });
    expect(periodBuckets('mes', { year: 2024, month: 1 }, today).buckets).toHaveLength(5); // bisiesto
  });

  it('año: de enero al mes elegido', () => {
    const p = periodBuckets('año', sep, today);
    expect(p.buckets).toHaveLength(9);
    expect(p.range).toEqual({ start: '2026-01-01T00:00:00', end: '2026-10-01T00:00:00' });
  });

  it('reparte sumas diarias y calcula alturas proporcionales al máximo', () => {
    const p = periodBuckets('mes', sep, today);
    const bars = aggregateBuckets(p, [
      { day: '2026-09-01', income: 0, expense: 1000 },
      { day: '2026-09-07', income: 0, expense: 500 },
      { day: '2026-09-25', income: 200000, expense: 0 },
      { day: '2026-09-30', income: 0, expense: 300 },
      { day: '2026-10-01', income: 999, expense: 999 },
    ]);
    expect(bars.map((b) => b.expense)).toEqual([1500, 0, 0, 0, 300]);
    expect(bars[3].income).toBe(200000);
    expect(bars[3].current).toBe(true);
    const h = barHeights(bars, 88);
    expect(h[3].income).toBe(88);
    expect(h[1].expense).toBe(3);
  });
});

describe('presupuestos', () => {
  it('avisa al 80 % y se supera al 100 %', () => {
    expect(budgetStatus(38000, 45000, 0).level).toBe('warning');
    expect(budgetStatus(38000, 45000, 0).percent).toBe(84);
    expect(budgetStatus(65000, 65000, 0).level).toBe('over');
    expect(budgetStatus(70000, 65000, 0).percent).toBe(100);
    expect(budgetStatus(10000, 45000, 0).level).toBe('ok');
  });

  it('sin límite muestra el porcentaje del total', () => {
    expect(budgetStatus(21000, null, 164000)).toMatchObject({ limit: null, percent: 13, level: 'ok' });
  });

  it('los meses pasados conservan su límite', () => {
    const rows = [
      { categoryId: 'c', amountCents: 40000, validFrom: '2026-01-01T00:00:00' },
      { categoryId: 'c', amountCents: 45000, validFrom: '2026-09-01T00:00:00' },
      { categoryId: null, amountCents: 180000, validFrom: '2026-01-01T00:00:00' },
    ];
    expect(effectiveBudget(rows, 'c', '2026-09-01T00:00:00')).toBe(40000);
    expect(effectiveBudget(rows, 'c', '2026-10-01T00:00:00')).toBe(45000);
    expect(effectiveBudget(rows, null, '2026-10-01T00:00:00')).toBe(180000);
    expect(effectiveBudget(rows, 'c', '2025-12-01T00:00:00')).toBeNull();
  });

  it('comparación con el mes anterior', () => {
    expect(monthOverMonth(164000, 182000)).toBe(-10);
    expect(monthOverMonth(257000, 249500)).toBe(3);
    expect(monthOverMonth(100, 0)).toBeNull();
  });
});

describe('recurrentes', () => {
  it('mensual conserva el día de anclaje', () => {
    expect(nextOccurrence('2026-01-31T09:00:00', 'monthly', 31)).toBe('2026-02-28T09:00:00');
    expect(nextOccurrence('2026-02-28T09:00:00', 'monthly', 31)).toBe('2026-03-31T09:00:00');
    expect(nextOccurrence('2026-12-25T09:00:00', 'monthly', 25)).toBe('2027-01-25T09:00:00');
    expect(nextOccurrence('2026-09-27T09:00:00', 'weekly', 27)).toBe('2026-10-04T09:00:00');
    expect(nextOccurrence('2024-02-29T09:00:00', 'yearly', 29)).toBe('2025-02-28T09:00:00');
  });

  it('genera las pendientes hasta hoy', () => {
    const r = dueOccurrences('2026-07-25T09:00:00', 'monthly', 25, '2026-09-27T20:00:00');
    expect(r.due).toEqual(['2026-07-25T09:00:00', '2026-08-25T09:00:00', '2026-09-25T09:00:00']);
    expect(r.nextRunAt).toBe('2026-10-25T09:00:00');
    expect(dueOccurrences('2026-10-25T09:00:00', 'monthly', 25, '2026-09-27T20:00:00').due).toEqual([]);
  });
});

describe('estadísticas', () => {
  it('agrupa en «Otros» a partir de la quinta categoría', () => {
    const totals = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ categoryId: id, name: id.toUpperCase(), total: (6 - i) * 100 }));
    const s = donutSlices(totals);
    expect(s.map((x) => x.name)).toEqual(['A', 'B', 'C', 'D', 'Otros']);
    expect(s[4].total).toBe(300);
    expect(s[4].categoryIds).toEqual(['e', 'f']);
    expect(donutSlices(totals.slice(0, 5))).toHaveLength(5);
  });

  it('arcos del anillo', () => {
    const arcs = donutArcs([1, 1], 100, 2);
    expect(arcs).toEqual([
      { dash: 48, offset: -0 },
      { dash: 48, offset: -50 },
    ]);
    expect(donutArcs([5], 100)[0].dash).toBe(100);
  });
});

describe('lector de Google Wallet', () => {
  it.each([
    ['Mercadona', '64,30 € con Visa •••• 1234', 6430, 'Mercadona'],
    ['MERCADONA 1234', 'Pagado 1.064,30 €', 106430, 'MERCADONA 1234'],
    ['Google Wallet', 'Has pagado 12,50 € en Café Central con Mastercard', 1250, 'Café Central'],
    ['Starbucks', '€4.20 with Visa ••1234', 420, 'Starbucks'],
    ['Fnac', '€1500 with Visa', 150000, 'Fnac'],
    ['Fnac', '€1234.50 with Visa', 123450, 'Fnac'],
    ['Fnac', '€1,234.50 with Visa', 123450, 'Fnac'],
    ['Fnac', '1234,50 € con Visa', 123450, 'Fnac'],
    ['Fnac', 'Visa •••• 1234 125,00 €', 12500, 'Fnac'],
    ['Fnac', '12,50\u00A0€ con Visa', 1250, 'Fnac'],
    ['DELIVERY77XY QWERTZUI', '18,40€ con Tarjeta Comida ****', 1840, 'DELIVERY77XY QWERTZUI'],
    ['Librería Central', '7,15€ con Visa ****', 715, 'Librería Central'],
    ['Burger Plaza', '14,90 con Visa ****', 1490, 'Burger Plaza'],
    ['Termina de configurar tu tarjeta ****', 'Ya casi has terminado, solo falta que verifiques tu tarjeta', 0, ''],
    ['Visa', 'Tarjeta 1234 con PIN', 0, ''],
    ['Zara', 'EUR 3', 0, ''],
  ])('%s / %s', (title, text, cents, merchant) => {
    const r = parseWalletNotification(title, text);
    if (cents === 0) expect(r).toBeNull();
    else expect(r).toEqual({ amountCents: cents, merchant });
  });

  it('normaliza el comercio para las reglas', () => {
    expect(merchantKey('MERCADONA 1234')).toBe('mercadona');
    expect(merchantKey('Café  Central*Madrid')).toBe('cafe central');
  });

  it('se guarda solo tras 2 confirmaciones seguidas', () => {
    const one = learnRule(null, 'comida');
    expect(one).toEqual({ categoryId: 'comida', timesConfirmed: 1, autoSave: false });
    const two = learnRule(one, 'comida');
    expect(two.autoSave).toBe(true);
    expect(learnRule(two, 'ocio')).toEqual({ categoryId: 'ocio', timesConfirmed: 1, autoSave: false });
  });
});

describe('CSV', () => {
  it('usa ; y coma decimal', () => {
    const csv = toCsv([
      { occurredAt: '2026-09-27T18:42:00', kind: 'expense', category: 'Comida', concept: 'Súper; tienda', amountCents: 106430, source: 'wallet', note: null },
      { occurredAt: '2026-09-25T09:00:00', kind: 'income', category: 'Salario', concept: 'Nómina', amountCents: 215000, source: 'manual', note: 'dice "hola"' },
    ]);
    const lines = csv.replace('﻿', '').trim().split('\r\n');
    expect(lines[0]).toBe('Fecha;Tipo;Categoría;Concepto;Importe;Origen;Nota');
    expect(lines[1]).toBe('27/09/2026 18:42;Gasto;Comida;"Súper; tienda";-1064,30;Google Wallet;');
    expect(lines[2]).toBe('25/09/2026 09:00;Ingreso;Salario;Nómina;2150,00;A mano;"dice ""hola"""');
  });

  it('el texto que empieza por = + - @ no se ejecuta como fórmula; el importe sigue siendo número', () => {
    const csv = toCsv([
      { occurredAt: '2026-09-27T18:42:00', kind: 'expense', category: '@Ocio', concept: '=HYPERLINK("x")', amountCents: 500, source: 'wallet', note: '-nota' },
    ]);
    expect(csv.trim().split('\r\n')[1]).toBe(`27/09/2026 18:42;Gasto;'@Ocio;"'=HYPERLINK(""x"")";-5,00;Google Wallet;'-nota`);
  });
});
