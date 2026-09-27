import { newId } from '@/lib/ids';
import { accounts, categories } from './schema';
import type { AppDb } from './types';

// Categorías del diseño. `color` es una clave de la paleta de categorías (src/ui/theme.ts)
// e `icon`, un nombre de src/ui/Icon.tsx.
export const DEFAULT_CATEGORIES: { name: string; kind: 'expense' | 'income'; icon: string; color: string }[] = [
  { name: 'Comida', kind: 'expense', icon: 'cart', color: 'orange' },
  { name: 'Vivienda', kind: 'expense', icon: 'home', color: 'indigo' },
  { name: 'Transporte', kind: 'expense', icon: 'bus', color: 'blue' },
  { name: 'Ocio', kind: 'expense', icon: 'ticket', color: 'yellow' },
  { name: 'Salud', kind: 'expense', icon: 'heart', color: 'pink' },
  { name: 'Regalos', kind: 'expense', icon: 'gift', color: 'green' },
  { name: 'Tecnología', kind: 'expense', icon: 'laptop', color: 'gray' },
  { name: 'Salario', kind: 'income', icon: 'work', color: 'blue' },
  { name: 'Freelance', kind: 'income', icon: 'laptop', color: 'indigo' },
  { name: 'Regalos', kind: 'income', icon: 'gift', color: 'green' },
  { name: 'Intereses', kind: 'income', icon: 'percent', color: 'yellow' },
  { name: 'Ventas', kind: 'income', icon: 'tag', color: 'pink' },
  { name: 'Reembolsos', kind: 'income', icon: 'pulse', color: 'orange' },
];

export const MAIN_ACCOUNT_NAME = 'Cuenta principal';

/** Primera apertura: la cuenta principal y las categorías del diseño. No hace nada si ya existen. */
export function seedIfEmpty(db: AppDb, createdAt: string): void {
  const existing = db.select({ id: accounts.id }).from(accounts).limit(1).all();
  if (existing.length > 0) return;
  db.transaction((tx) => {
    tx.insert(accounts).values({ id: newId(), name: MAIN_ACCOUNT_NAME, initialBalanceCents: 0, createdAt }).run();
    DEFAULT_CATEGORIES.forEach((c, i) => {
      tx.insert(categories).values({ id: newId(), ...c, sortOrder: i }).run();
    });
  });
}
