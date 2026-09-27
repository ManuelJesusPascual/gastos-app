import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Ids: UUID de texto. Fechas: texto ISO local ("2026-09-27T18:42:00"). Importes: enteros en céntimos.

export const accounts = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  initialBalanceCents: integer('initial_balance_cents').notNull().default(0),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: ['expense', 'income'] }).notNull(),
  icon: text('icon').notNull(),
  color: text('color').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
});

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    categoryId: text('category_id').notNull(),
    kind: text('kind', { enum: ['expense', 'income'] }).notNull(),
    /** Siempre positivo: el signo lo da kind. */
    amountCents: integer('amount_cents').notNull(),
    occurredAt: text('occurred_at').notNull(),
    concept: text('concept'),
    note: text('note'),
    source: text('source', { enum: ['manual', 'wallet'] }).notNull().default('manual'),
    recurrenceId: text('recurrence_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    /** Borrado suave para poder deshacer. */
    deletedAt: text('deleted_at'),
  },
  (t) => [
    index('tx_occurred_at').on(t.occurredAt),
    index('tx_category_occurred').on(t.categoryId, t.occurredAt),
    index('tx_deleted_at').on(t.deletedAt),
  ],
);

export const budgets = sqliteTable('budgets', {
  id: text('id').primaryKey(),
  /** Nulo = presupuesto mensual global. */
  categoryId: text('category_id'),
  amountCents: integer('amount_cents').notNull(),
  validFrom: text('valid_from').notNull(),
});

export const recurrences = sqliteTable('recurrences', {
  id: text('id').primaryKey(),
  /** JSON con el movimiento a repetir (RecurrenceTemplate). */
  template: text('template').notNull(),
  rule: text('rule', { enum: ['weekly', 'monthly', 'yearly'] }).notNull(),
  nextRunAt: text('next_run_at').notNull(),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
});

export const captures = sqliteTable('captures', {
  id: text('id').primaryKey(),
  source: text('source').notNull(),
  rawText: text('raw_text').notNull(),
  amountCents: integer('amount_cents'),
  merchant: text('merchant'),
  capturedAt: text('captured_at').notNull(),
  status: text('status', { enum: ['pending', 'saved', 'dismissed'] }).notNull(),
  transactionId: text('transaction_id'),
});

export const merchantRules = sqliteTable('merchant_rules', {
  id: text('id').primaryKey(),
  pattern: text('pattern').notNull().unique(),
  categoryId: text('category_id').notNull(),
  timesConfirmed: integer('times_confirmed').notNull().default(0),
  autoSave: integer('auto_save', { mode: 'boolean' }).notNull().default(false),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type Account = typeof accounts.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type Budget = typeof budgets.$inferSelect;
export type Recurrence = typeof recurrences.$inferSelect;
export type Capture = typeof captures.$inferSelect;
export type MerchantRule = typeof merchantRules.$inferSelect;
export type Kind = Transaction['kind'];
