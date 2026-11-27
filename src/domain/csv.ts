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

/**
 * Texto que viene del usuario o de un aviso de Wallet: si empieza por = + - @, Excel lo ejecutaría
 * como fórmula. Se antepone un apóstrofo para que se lea como texto.
 */
function text(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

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
        text(r.category),
        text(r.concept ?? ''),
        amount,
        r.source === 'wallet' ? 'Google Wallet' : 'A mano',
        text(r.note ?? ''),
      ]
        .map(cell)
        .join(';'),
    );
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}
