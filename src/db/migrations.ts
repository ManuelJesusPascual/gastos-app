// Migraciones versionadas. La versión aplicada se guarda en PRAGMA user_version.
// Nunca se edita una migración publicada: los cambios van en una nueva al final de la lista,
// y si afectan a los datos, con su transformación en UPGRADES de src/domain/backup.ts.

export const MIGRATIONS: string[][] = [
  // v1
  [
    `CREATE TABLE accounts (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      initial_balance_cents INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE transactions (
      id TEXT PRIMARY KEY NOT NULL,
      account_id TEXT NOT NULL REFERENCES accounts(id),
      category_id TEXT NOT NULL REFERENCES categories(id),
      kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      occurred_at TEXT NOT NULL,
      concept TEXT,
      note TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      recurrence_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    )`,
    `CREATE INDEX tx_occurred_at ON transactions (occurred_at)`,
    `CREATE INDEX tx_category_occurred ON transactions (category_id, occurred_at)`,
    `CREATE INDEX tx_deleted_at ON transactions (deleted_at)`,
    `CREATE TABLE budgets (
      id TEXT PRIMARY KEY NOT NULL,
      category_id TEXT,
      amount_cents INTEGER NOT NULL,
      valid_from TEXT NOT NULL
    )`,
    `CREATE TABLE recurrences (
      id TEXT PRIMARY KEY NOT NULL,
      template TEXT NOT NULL,
      rule TEXT NOT NULL,
      next_run_at TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    )`,
    `CREATE TABLE captures (
      id TEXT PRIMARY KEY NOT NULL,
      source TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      amount_cents INTEGER,
      merchant TEXT,
      captured_at TEXT NOT NULL,
      status TEXT NOT NULL,
      transaction_id TEXT
    )`,
    `CREATE INDEX captures_status ON captures (status, captured_at)`,
    `CREATE TABLE merchant_rules (
      id TEXT PRIMARY KEY NOT NULL,
      pattern TEXT NOT NULL UNIQUE,
      category_id TEXT NOT NULL,
      times_confirmed INTEGER NOT NULL DEFAULT 0,
      auto_save INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    )`,
  ],
];

export const SCHEMA_VERSION = MIGRATIONS.length;
