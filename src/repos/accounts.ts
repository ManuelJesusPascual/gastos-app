import { asc, eq } from 'drizzle-orm';
import { accounts, type Account } from '@/db/schema';
import type { AppDb } from '@/db/types';

/** Solo hay una cuenta, «Cuenta principal», creada al instalar. */
export function getMainAccount(db: AppDb): Account {
  const acc = db.select().from(accounts).where(eq(accounts.archived, false)).orderBy(asc(accounts.createdAt)).limit(1).get();
  if (!acc) throw new Error('No hay cuenta principal: la base no se ha inicializado');
  return acc;
}

export function setInitialBalance(db: AppDb, accountId: string, cents: number): void {
  db.update(accounts).set({ initialBalanceCents: cents }).where(eq(accounts.id, accountId)).run();
}
