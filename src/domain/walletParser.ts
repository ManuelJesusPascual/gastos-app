import type { Cents } from './money';
import { parseAmount } from './money';

// Lector de los avisos que Google Wallet muestra tras cada pago.
// El texto exacto depende de la tarjeta y del idioma: el servicio nativo de Android
// (modules/wallet-listener) aplica la misma lógica; este lector se usa para revisar
// capturas guardadas en modo de prueba y para las pruebas unitarias.
// Si cambias las reglas aquí, cambia también WalletParser.kt.

export type ParsedPayment = { amountCents: Cents; merchant: string };

// Número completo: con separador de miles (al menos un grupo) o sin él. Los límites (?<!\d) y (?!\d)
// impiden quedarse con parte de un número ("€1500" no es 150) o pegarlo a los dígitos de la tarjeta.
const NUM = String.raw`(?<!\d)(\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?!\d)`;
// Sin símbolo solo si lleva dos decimales y va seguido de «con …» («14,90 con Visa»), para no
// tomar por importe los dígitos de una tarjeta.
const BARE = String.raw`(?<!\d)(\d{1,3}(?:[.,\s]\d{3})*[.,]\d{2})(?=\s+(?:con|with)\s)`;
const AMOUNT_RE = new RegExp(String.raw`€\s?${NUM}|${NUM}\s?(?:€|EUR)|${BARE}`, 'i');

const GENERIC_TITLES = /^(google wallet|google pay|wallet|pago|pago realizado|payment|compra)$/i;

export function parseWalletNotification(title: string, text: string): ParsedPayment | null {
  const full = `${title}\n${text}`;
  const m = full.match(AMOUNT_RE);
  if (!m) return null;
  const amountCents = parseAmount((m[1] ?? m[2] ?? m[3]).replace(/\s/g, '.'));
  if (amountCents === null || amountCents <= 0) return null;

  let merchant = title.trim();
  if (!merchant || GENERIC_TITLES.test(merchant) || AMOUNT_RE.test(merchant)) {
    const at = text.match(/(?:en|at)\s+(.+?)(?:\s+(?:con|with)\s|[.\n]|$)/i);
    merchant = at ? at[1].trim() : '';
  }
  if (!merchant) return null;
  return { amountCents, merchant };
}

/** Clave con la que se buscan las reglas de comercios: minúsculas, sin acentos ni números de tienda. */
export function merchantKey(merchant: string): string {
  return merchant
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[*#]+.*$/, '')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\b\d+\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export type MerchantRuleState = { categoryId: string; timesConfirmed: number; autoSave: boolean };

export const AUTO_SAVE_AFTER = 2;

/** Aprende de lo que confirma el usuario: tras 2 confirmaciones seguidas con la misma categoría, se guarda solo. */
export function learnRule(prev: MerchantRuleState | null, confirmedCategoryId: string): MerchantRuleState {
  if (!prev || prev.categoryId !== confirmedCategoryId) {
    return { categoryId: confirmedCategoryId, timesConfirmed: 1, autoSave: false };
  }
  const timesConfirmed = prev.timesConfirmed + 1;
  return { categoryId: confirmedCategoryId, timesConfirmed, autoSave: timesConfirmed >= AUTO_SAVE_AFTER };
}
