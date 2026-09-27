import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { captures, categories, merchantRules, type Capture, type MerchantRule } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { learnRule, merchantKey } from '@/domain/walletParser';
import { newId } from '@/lib/ids';
import { createTransaction } from './transactions';

// Avisos de Google Wallet leídos por el servicio nativo (modules/wallet-listener) y reglas de comercios.

export function listCaptures(db: AppDb, limit = 50): Capture[] {
  return db.select().from(captures).orderBy(desc(captures.capturedAt)).limit(limit).all();
}

/** Pagos leídos pendientes de confirmar (con importe y comercio reconocidos). */
export function pendingCaptures(db: AppDb): Capture[] {
  return db
    .select()
    .from(captures)
    .where(and(eq(captures.status, 'pending'), isNotNull(captures.amountCents), isNotNull(captures.merchant)))
    .orderBy(desc(captures.capturedAt))
    .all();
}

export function getCapture(db: AppDb, id: string): Capture | undefined {
  return db.select().from(captures).where(eq(captures.id, id)).get();
}

export function insertCapture(
  db: AppDb,
  input: { rawText: string; amountCents: number | null; merchant: string | null; capturedAt: string },
): string {
  const id = newId();
  db.insert(captures).values({ id, source: 'google_wallet', status: 'pending', transactionId: null, ...input }).run();
  return id;
}

export function dismissCapture(db: AppDb, id: string): void {
  db.update(captures).set({ status: 'dismissed' }).where(eq(captures.id, id)).run();
}

export function findRule(db: AppDb, merchant: string): MerchantRule | undefined {
  return db.select().from(merchantRules).where(eq(merchantRules.pattern, merchantKey(merchant))).get();
}

/** Recuerda la categoría confirmada para el comercio (si corriges una categoría, se aprende). */
export function learnMerchant(db: AppDb, merchant: string, categoryId: string): MerchantRule {
  const pattern = merchantKey(merchant);
  const prev = findRule(db, merchant);
  const next = learnRule(prev ? { categoryId: prev.categoryId, timesConfirmed: prev.timesConfirmed, autoSave: prev.autoSave } : null, categoryId);
  if (prev) {
    db.update(merchantRules).set(next).where(eq(merchantRules.id, prev.id)).run();
    return { ...prev, ...next };
  }
  const rule = { id: newId(), pattern, ...next };
  db.insert(merchantRules).values(rule).run();
  return rule;
}

/** El usuario guardó el movimiento de una captura: se enlaza y se aprende la regla. */
export function confirmCapture(db: AppDb, captureId: string, transactionId: string, categoryId: string): void {
  const cap = getCapture(db, captureId);
  if (!cap) return;
  db.transaction((t) => {
    t.update(captures).set({ status: 'saved', transactionId }).where(eq(captures.id, captureId)).run();
    if (cap.merchant) learnMerchant(t as unknown as AppDb, cap.merchant, categoryId);
  });
}

export type MerchantRuleView = MerchantRule & { categoryName: string };

export function listRules(db: AppDb): MerchantRuleView[] {
  return db
    .select({
      id: merchantRules.id,
      pattern: merchantRules.pattern,
      categoryId: merchantRules.categoryId,
      timesConfirmed: merchantRules.timesConfirmed,
      autoSave: merchantRules.autoSave,
      categoryName: categories.name,
    })
    .from(merchantRules)
    .innerJoin(categories, eq(categories.id, merchantRules.categoryId))
    .orderBy(merchantRules.pattern)
    .all();
}

export function updateRule(db: AppDb, id: string, patch: Partial<Pick<MerchantRule, 'categoryId' | 'autoSave'>>): void {
  db.update(merchantRules).set(patch).where(eq(merchantRules.id, id)).run();
}

export function deleteRule(db: AppDb, id: string): void {
  db.delete(merchantRules).where(eq(merchantRules.id, id)).run();
}

export type AutoSaved = { captureId: string; transactionId: string; amountCents: number; merchant: string; categoryName: string };

/**
 * Procesa las capturas pendientes que el servicio nativo no pudo guardar solo
 * (por ejemplo, si la app estaba abierta). Con regla segura y modo automático, crea el gasto.
 */
export function processPendingCaptures(db: AppDb, opts: { mode: 'auto' | 'confirm'; accountId: string; nowIso: string }): AutoSaved[] {
  if (opts.mode !== 'auto') return [];
  const saved: AutoSaved[] = [];
  for (const cap of pendingCaptures(db)) {
    const rule = findRule(db, cap.merchant!);
    if (!rule?.autoSave) continue;
    const cat = db.select().from(categories).where(eq(categories.id, rule.categoryId)).get();
    if (!cat || cat.archived || cat.kind !== 'expense') continue;
    db.transaction((t) => {
      const txId = createTransaction(
        t as unknown as AppDb,
        {
          kind: 'expense',
          amountCents: cap.amountCents!,
          categoryId: rule.categoryId,
          occurredAt: cap.capturedAt,
          concept: cap.merchant,
          source: 'wallet',
          accountId: opts.accountId,
        },
        opts.nowIso,
      );
      t.update(captures).set({ status: 'saved', transactionId: txId }).where(eq(captures.id, cap.id)).run();
      saved.push({ captureId: cap.id, transactionId: txId, amountCents: cap.amountCents!, merchant: cap.merchant!, categoryName: cat.name });
    });
  }
  return saved;
}
