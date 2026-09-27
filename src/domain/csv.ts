import type { Cents } from './money';
import { formatNumber } from './money';

export type CsvRow = {
  occurredAt: string;
  kind: 'expense' | 'income';
  category: string;
  concept: string | null;
  amountCents: Cents;
  source: 'manual' | 'wallet';
  note: string | null;
};

const HEADER = ['Fecha', 'Tipo', 'Categoría', 'Concepto', 'Importe', 'Origen', 'Nota'];

function cell(v: string): string {
  return /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/**
 * Una fila por movimiento. Separador «;» y coma decimal para que Excel en español lo abra bien.
 * Los gastos van en negativo. Empieza con BOM para que Excel detecte UTF-8.
 */
export function toCsv(rows: CsvRow[]): string {
  const lines = [HEADER.join(';')];
  for (const r of rows) {
    const [date, time] = r.occurredAt.split('T');
    const [y, m, d] = date.split('-');
    const amount = (r.kind === 'expense' ? '-' : '') + formatNumber(r.amountCents).replace(/\./g, '');
    lines.push(
      [
        `${d}/${m}/${y} ${time.slice(0, 5)}`,
        r.kind === 'expense' ? 'Gasto' : 'Ingreso',
        r.category,
        r.concept ?? '',
        amount,
        r.source === 'wallet' ? 'Google Wallet' : 'A mano',
        r.note ?? '',
      ]
        .map(cell)
        .join(';'),
    );
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}
