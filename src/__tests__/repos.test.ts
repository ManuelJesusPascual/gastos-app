import { digestStringAsync } from 'expo-crypto';
import { sql } from 'drizzle-orm';
import { MIGRATIONS, SCHEMA_VERSION } from '@/db/migrations';
import { migrate, getSchemaVersion } from '@/db/migrate';
import { createBackup, stableStringify, validateBackup } from '@/domain/backup';
import { monthRange } from '@/domain/dates';
import { getMainAccount, setInitialBalance } from '@/repos/accounts';
import { exportAllTables, replaceAllTables } from '@/repos/backup';
import { getBudget, setBudget } from '@/repos/budgets';
import {
  confirmCapture,
  findRule,
  insertCapture,
  learnMerchant,
  pendingCaptures,
  processPendingCaptures,
} from '@/repos/captures';
import { createCategory, listCategories, mostUsedCategoryId, updateCategory } from '@/repos/categories';
import { generateDueRecurrences, setRepeat } from '@/repos/recurrences';
import { getSettings, setSetting } from '@/repos/settings';
import {
  categorySpent,
  categoryTotals,
  countOnDay,
  createTransaction,
  dailySums,
  deleteTransaction,
  findWalletDuplicate,
  getTransaction,
  latestTransactions,
  listTransactions,
  restoreTransaction,
  sumsInRange,
  totalBalance,
  updateTransaction,
} from '@/repos/transactions';
import { createTestDb } from './testDb';

const NOW = '2026-09-27T20:00:00';
const hash = (t: string) => digestStringAsync('SHA-256' as never, t);

function setup() {
  const db = createTestDb();
  const account = getMainAccount(db);
  const cat = (name: string, kind: 'expense' | 'income' = 'expense') => listCategories(db, kind).find((c) => c.name === name)!.id;
  const add = (kind: 'expense' | 'income', category: string, amountCents: number, occurredAt: string, extra: object = {}) =>
    createTransaction(db, { kind, amountCents, categoryId: cat(category, kind), occurredAt, accountId: account.id, ...extra }, NOW);
  return { db, account, cat, add };
}

describe('migraciones', () => {
  it('aplica todas y son idempotentes', () => {
    const db = createTestDb({ seed: false });
    expect(getSchemaVersion(db)).toBe(SCHEMA_VERSION);
    expect(migrate(db)).toBe(SCHEMA_VERSION);
  });

  it('una migración que falla no deja cambios ni sube la versión', () => {
    const db = createTestDb({ seed: false });
    MIGRATIONS.push(['CREATE TABLE extra (id TEXT)', 'INSERT INTO tabla_que_no_existe VALUES (1)']);
    try {
      expect(() => migrate(db)).toThrow();
      expect(getSchemaVersion(db)).toBe(SCHEMA_VERSION);
      expect(db.all(sql`SELECT name FROM sqlite_master WHERE name = 'extra'`)).toHaveLength(0);
    } finally {
      MIGRATIONS.pop();
    }
  });

  it('precarga la cuenta y las 13 categorías del diseño', () => {
    const { db } = setup();
    expect(getMainAccount(db).name).toBe('Cuenta principal');
    expect(listCategories(db, 'expense').map((c) => c.name)).toEqual(['Comida', 'Vivienda', 'Transporte', 'Ocio', 'Salud', 'Regalos', 'Tecnología']);
    expect(listCategories(db, 'income')).toHaveLength(6);
  });
});

describe('categorías', () => {
  it('rechaza nombres vacíos, largos o repetidos dentro del tipo', () => {
    const { db, cat } = setup();
    const icon = { icon: 'dots', color: 'green' };
    expect(() => createCategory(db, { name: '  ', kind: 'expense', ...icon })).toThrow('Escribe un nombre');
    expect(() => createCategory(db, { name: 'x'.repeat(31), kind: 'expense', ...icon })).toThrow('30 caracteres');
    expect(() => createCategory(db, { name: ' comida ', kind: 'expense', ...icon })).toThrow('Ya existe la categoría «Comida»');
    expect(() => createCategory(db, { name: 'TECNOLOGIA', kind: 'expense', ...icon })).toThrow('«Tecnología»');
    expect(createCategory(db, { name: 'Comida', kind: 'income', ...icon })).toBeTruthy();
    expect(() => updateCategory(db, cat('Ocio'), { name: 'Salud' })).toThrow('Ya existe');
    updateCategory(db, cat('Ocio'), { name: ' Ocio ' });
    expect(listCategories(db, 'expense').some((c) => c.name === 'Ocio')).toBe(true);
  });

  it('una archivada bloquea su nombre y se puede desarchivar', () => {
    const { db, cat } = setup();
    const id = cat('Ocio');
    updateCategory(db, id, { archived: true });
    expect(() => createCategory(db, { name: 'ocio', kind: 'expense', icon: 'dots', color: 'green' })).toThrow('archivada');
    updateCategory(db, id, { archived: false });
    expect(listCategories(db, 'expense').some((c) => c.id === id)).toBe(true);
  });

  it('no deja archivar la última categoría del tipo', () => {
    const { db } = setup();
    const income = listCategories(db, 'income');
    income.slice(1).forEach((c) => updateCategory(db, c.id, { archived: true }));
    expect(() => updateCategory(db, income[0].id, { archived: true })).toThrow('última categoría');
  });
});

describe('movimientos', () => {
  it('balance del mes, saldo total y borrado con deshacer', () => {
    const { db, account, add } = setup();
    setInitialBalance(db, account.id, 100000);
    add('income', 'Salario', 215000, '2026-09-25T09:00:00', { concept: 'Nómina' });
    const súper = add('expense', 'Comida', 6430, '2026-09-27T18:42:00', { concept: 'Supermercado' });
    add('expense', 'Ocio', 1800, '2026-08-31T23:59:59');
    const sep = monthRange({ year: 2026, month: 8 });
    expect(sumsInRange(db, sep)).toEqual({ income: 215000, expense: 6430 });
    expect(totalBalance(db)).toBe(100000 + 215000 - 6430 - 1800);

    deleteTransaction(db, súper, NOW);
    expect(sumsInRange(db, sep).expense).toBe(0);
    expect(latestTransactions(db, 2).map((t) => t.concept)).toEqual(['Nómina', null]);
    restoreTransaction(db, súper);
    expect(sumsInRange(db, sep).expense).toBe(6430);
  });

  it('rechaza importes no positivos', () => {
    const { add } = setup();
    expect(() => add('expense', 'Comida', 0, NOW)).toThrow();
  });

  it('lista con filtro y búsqueda por concepto o categoría', () => {
    const { db, add } = setup();
    add('expense', 'Comida', 6430, '2026-09-27T18:42:00', { concept: 'Supermercado' });
    add('expense', 'Transporte', 2180, '2026-09-24T08:00:00', { concept: 'Abono 100%' });
    add('income', 'Freelance', 42000, '2026-09-22T10:00:00', { concept: 'Proyecto web' });
    const sep = monthRange({ year: 2026, month: 8 });
    expect(listTransactions(db, sep).map((t) => t.concept)).toEqual(['Supermercado', 'Abono 100%', 'Proyecto web']);
    expect(listTransactions(db, sep, { kind: 'income' })).toHaveLength(1);
    expect(listTransactions(db, sep, { search: 'super' })).toHaveLength(1);
    expect(listTransactions(db, sep, { search: 'transp' })[0].concept).toBe('Abono 100%');
    expect(listTransactions(db, sep, { search: '100%' })).toHaveLength(1);
    expect(listTransactions(db, sep, { search: '%' })).toHaveLength(1);
  });

  it('sumas diarias, por categoría y más usada', () => {
    const { db, add, cat } = setup();
    add('expense', 'Comida', 1000, '2026-09-01T10:00:00');
    add('expense', 'Comida', 500, '2026-09-01T20:00:00');
    add('expense', 'Ocio', 700, '2026-09-02T10:00:00');
    const sep = monthRange({ year: 2026, month: 8 });
    expect(dailySums(db, sep)).toEqual([
      { day: '2026-09-01', income: 0, expense: 1500 },
      { day: '2026-09-02', income: 0, expense: 700 },
    ]);
    expect(categoryTotals(db, sep, 'expense').find((c) => c.name === 'Comida')?.total).toBe(1500);
    expect(categorySpent(db, cat('Ocio'), sep)).toBe(700);
    expect(mostUsedCategoryId(db, 'expense')).toBe(cat('Comida'));
    expect(mostUsedCategoryId(db, 'income')).toBe(listCategories(db, 'income')[0].id);
    expect(countOnDay(db, '2026-09-01')).toBe(2);
  });

  it('editar cambia los campos indicados', () => {
    const { db, add, cat } = setup();
    const id = add('expense', 'Comida', 1000, '2026-09-01T10:00:00', { note: 'x' });
    updateTransaction(db, id, { amountCents: 2500, categoryId: cat('Ocio'), note: '' }, NOW);
    const t = getTransaction(db, id)!;
    expect(t).toMatchObject({ amountCents: 2500, categoryName: 'Ocio', note: null, updatedAt: NOW });
  });
});

describe('presupuestos', () => {
  it('un cambio crea fila nueva y los meses pasados conservan el límite', () => {
    const { db, cat } = setup();
    setBudget(db, cat('Comida'), 40000, '2026-08-01T00:00:00');
    setBudget(db, cat('Comida'), 45000, '2026-09-01T00:00:00');
    setBudget(db, cat('Comida'), 46000, '2026-09-01T00:00:00');
    expect(getBudget(db, cat('Comida'), monthRange({ year: 2026, month: 7 }).end)).toBe(40000);
    expect(getBudget(db, cat('Comida'), monthRange({ year: 2026, month: 8 }).end)).toBe(46000);
    setBudget(db, null, 180000, '2026-09-01T00:00:00');
    expect(getBudget(db, null, monthRange({ year: 2026, month: 8 }).end)).toBe(180000);
    setBudget(db, cat('Comida'), 0, '2026-10-01T00:00:00');
    expect(getBudget(db, cat('Comida'), monthRange({ year: 2026, month: 9 }).end)).toBeNull();
  });
});

describe('recurrentes', () => {
  it('genera la nómina de cada mes al abrir la app', () => {
    const { db, add } = setup();
    const id = add('income', 'Salario', 215000, '2026-07-25T09:00:00', { concept: 'Nómina' });
    setRepeat(db, id, 'monthly', NOW);
    expect(generateDueRecurrences(db, NOW)).toBe(2);
    expect(generateDueRecurrences(db, NOW)).toBe(0);
    const all = listTransactions(db, { start: '2026-01-01T00:00:00', end: '2027-01-01T00:00:00' });
    expect(all.map((t) => t.occurredAt)).toEqual(['2026-09-25T09:00:00', '2026-08-25T09:00:00', '2026-07-25T09:00:00']);
    expect(all.every((t) => t.concept === 'Nómina' && t.recurrenceId)).toBe(true);

    setRepeat(db, id, 'none', NOW);
    expect(generateDueRecurrences(db, '2026-12-31T00:00:00')).toBe(0);
  });
});

describe('Google Wallet', () => {
  it('aprende reglas y guarda solo tras 2 confirmaciones', () => {
    const { db, account, cat, add } = setup();
    const c1 = insertCapture(db, { rawText: 'Mercadona\n64,30 €', amountCents: 6430, merchant: 'Mercadona', capturedAt: '2026-09-26T12:00:00' });
    const t1 = add('expense', 'Comida', 6430, '2026-09-26T12:00:00', { source: 'wallet' });
    confirmCapture(db, c1, t1, cat('Comida'));
    expect(findRule(db, 'MERCADONA')?.autoSave).toBe(false);
    expect(processPendingCaptures(db, { mode: 'auto', accountId: account.id, nowIso: NOW })).toEqual([]);

    learnMerchant(db, 'Mercadona 0042', cat('Comida'));
    expect(findRule(db, 'mercadona')?.autoSave).toBe(true);

    insertCapture(db, { rawText: '…', amountCents: 1210, merchant: 'Mercadona', capturedAt: '2026-09-27T10:00:00' });
    expect(processPendingCaptures(db, { mode: 'confirm', accountId: account.id, nowIso: NOW })).toEqual([]);
    const saved = processPendingCaptures(db, { mode: 'auto', accountId: account.id, nowIso: NOW });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ amountCents: 1210, categoryName: 'Comida' });
    expect(getTransaction(db, saved[0].transactionId)?.source).toBe('wallet');
    expect(pendingCaptures(db)).toHaveLength(0);
  });

  it('detecta un posible duplicado al anotar a mano', () => {
    const { db, add } = setup();
    add('expense', 'Comida', 6430, '2026-09-27T12:00:00', { source: 'wallet' });
    expect(findWalletDuplicate(db, 6430, '2026-09-27')).toBeDefined();
    expect(findWalletDuplicate(db, 6430, '2026-09-26')).toBeUndefined();
    expect(findWalletDuplicate(db, 6431, '2026-09-27')).toBeUndefined();
  });
});

describe('copia de seguridad', () => {
  it('ida y vuelta completa', async () => {
    const { db, add, cat } = setup();
    add('expense', 'Comida', 6430, '2026-09-27T18:42:00', { concept: 'Súper', note: 'con "comillas"' });
    add('income', 'Salario', 215000, '2026-09-25T09:00:00');
    setBudget(db, cat('Comida'), 45000, '2026-09-01T00:00:00');
    setSetting(db, 'theme', 'lavanda');
    createCategory(db, { name: 'Mascotas', kind: 'expense', icon: 'paw', color: 'green' });
    learnMerchant(db, 'Mercadona', cat('Comida'));

    const backup = await createBackup(exportAllTables(db), SCHEMA_VERSION, NOW, hash);
    const text = JSON.stringify(backup);

    const other = createTestDb();
    const v = await validateBackup(text, SCHEMA_VERSION, hash);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.summary).toEqual({ movements: 2, firstDate: '2026-09-25T09:00:00', lastDate: '2026-09-27T18:42:00', categories: 14, merchantRules: 1 });
    replaceAllTables(other, v.backup.data);
    expect(stableStringify(exportAllTables(other))).toBe(stableStringify(exportAllTables(db)));
    expect(getSettings(other).theme).toBe('lavanda');
  });

  it('rechaza archivos ajenos, dañados o de una versión más nueva', async () => {
    const { db } = setup();
    const backup = await createBackup(exportAllTables(db), SCHEMA_VERSION, NOW, hash);
    expect(await validateBackup('no es json', SCHEMA_VERSION, hash)).toEqual({ ok: false, reason: 'not-a-backup' });
    expect(await validateBackup(JSON.stringify({ hola: 1 }), SCHEMA_VERSION, hash)).toEqual({ ok: false, reason: 'not-a-backup' });
    const tampered = { ...backup, data: { ...backup.data, settings: [{ key: 'theme', value: 'arena' }] } };
    expect(await validateBackup(JSON.stringify(tampered), SCHEMA_VERSION, hash)).toEqual({ ok: false, reason: 'corrupted' });
    expect(await validateBackup(JSON.stringify({ ...backup, schemaVersion: SCHEMA_VERSION + 1 }), SCHEMA_VERSION, hash)).toEqual({
      ok: false,
      reason: 'newer-version',
    });
  });

  it('sustituye los datos aunque la base ya tenga movimientos', () => {
    const { db, add } = setup();
    add('expense', 'Comida', 6430, NOW);
    const saved = exportAllTables(db);
    add('expense', 'Comida', 100, NOW);
    replaceAllTables(db, saved);
    expect(stableStringify(exportAllTables(db))).toBe(stableStringify(saved));
  });

  it.each([
    ['columna ajena', (r: Record<string, unknown>) => ({ ...r, hack: 1 }), 'Columna no válida'],
    ['fecha ilegible', (r: Record<string, unknown>) => ({ ...r, occurred_at: 'ayer' }), 'Fecha no válida'],
    ['importe con decimales', (r: Record<string, unknown>) => ({ ...r, amount_cents: 12.5 }), 'Importe no válido'],
    ['valor que no es simple', (r: Record<string, unknown>) => ({ ...r, note: { x: 1 } }), 'Valor no válido'],
  ])('rechaza una copia con %s sin tocar los datos', (_name, mutate, message) => {
    const { db, add } = setup();
    add('expense', 'Comida', 6430, NOW);
    const before = stableStringify(exportAllTables(db));
    const bad = exportAllTables(db);
    bad.transactions = [mutate(bad.transactions[0])];
    expect(() => replaceAllTables(db, bad)).toThrow(message);
    expect(stableStringify(exportAllTables(db))).toBe(before);
  });

  it('si algo falla al importar, no cambia nada', async () => {
    const { db, add } = setup();
    add('expense', 'Comida', 6430, NOW);
    const before = stableStringify(exportAllTables(db));
    const bad = exportAllTables(db);
    bad.transactions = [{ ...bad.transactions[0], amount_cents: -5 }];
    expect(() => replaceAllTables(db, bad)).toThrow();
    expect(stableStringify(exportAllTables(db))).toBe(before);
  });
});
