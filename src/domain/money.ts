// Los importes se guardan siempre como enteros en céntimos (64,30 € = 6430).

export type Cents = number;

/** Convierte lo que escribe el usuario ("64,30", "1.250,5", "12.5") a céntimos. Devuelve null si no es válido. */
export function parseAmount(input: string): Cents | null {
  let s = input.trim().replace(/\s|€/g, '');
  if (!s) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    // El separador que aparece último es el decimal; el otro, de miles.
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    s = s.replace(',', '.');
  } else if (lastDot >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.250" en español son mil doscientos cincuenta.
    s = s.replace(/\./g, '');
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [int, dec = ''] = s.split('.');
  return Number(int) * 100 + Number((dec + '00').slice(0, 2));
}

function groupThousands(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 643050 → "6.430,50". Sin signo ni símbolo. */
export function formatNumber(cents: Cents, decimals: 0 | 2 = 2): string {
  const abs = Math.abs(Math.round(cents));
  if (decimals === 0) return groupThousands(String(Math.round(abs / 100)));
  const int = Math.floor(abs / 100);
  const dec = String(abs % 100).padStart(2, '0');
  return `${groupThousands(String(int))},${dec}`;
}

const MINUS = '−';

/** Importe con símbolo: "8.412,50 €", "−64,30 €". */
export function formatEuros(cents: Cents, opts: { decimals?: 0 | 2; sign?: 'auto' | 'always' | 'never' } = {}): string {
  const { decimals = 2, sign = 'auto' } = opts;
  return `${signPrefix(cents, sign)}${formatNumber(cents, decimals)} €`;
}

/** Importe sin símbolo y con signo: "+2.150,00", "−64,30". */
export function formatSigned(cents: Cents, decimals: 0 | 2 = 2): string {
  return `${signPrefix(cents, 'always')}${formatNumber(cents, decimals)}`;
}

function signPrefix(cents: Cents, sign: 'auto' | 'always' | 'never'): string {
  if (sign === 'never') return '';
  if (cents < 0) return MINUS;
  if (sign === 'always' && cents > 0) return '+';
  return '';
}

/** Para el campo de importe del formulario: 6430 → "64,30". */
export function centsToInput(cents: Cents): string {
  return formatNumber(cents, 2).replace(/\./g, '');
}
