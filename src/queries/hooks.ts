import { useQuery } from '@tanstack/react-query';
import { getDb } from '@/db/client';
import type { Kind } from '@/db/schema';
import { budgetStatus, effectiveBudget, monthOverMonth } from '@/domain/budgets';
import { addMonths, dayKey, monthRange, type YearMonth } from '@/domain/dates';
import { aggregateBuckets, periodBuckets, type PeriodKind } from '@/domain/periods';
import { donutSlices } from '@/domain/stats';
import { now } from '@/lib/clock';
import { listBudgetRows } from '@/repos/budgets';
import { listCaptures, listRules, pendingCaptures } from '@/repos/captures';
import { listCategories, mostUsedCategoryId } from '@/repos/categories';
import { getRecurrence } from '@/repos/recurrences';
import { getSettings } from '@/repos/settings';
import { getMainAccount } from '@/repos/accounts';
import {
  categorySpent,
  categoryTotals,
  dailySums,
  getTransaction,
  latestTransactions,
  listTransactions,
  sumsInRange,
  totalBalance,
  type TransactionView,
} from '@/repos/transactions';
import { DATA } from './client';

const ymKey = (m: YearMonth) => `${m.year}-${m.month}`;

export function useHome(month: YearMonth, period: PeriodKind) {
  return useQuery({
    queryKey: [DATA, 'home', ymKey(month), period],
    queryFn: () => {
      const db = getDb();
      const range = monthRange(month);
      const monthSums = sumsInRange(db, range);
      const p = periodBuckets(period, month, now());
      const bars = aggregateBuckets(p, dailySums(db, p.range));
      return {
        monthBalance: monthSums.income - monthSums.expense,
        totalBalance: totalBalance(db),
        periodIncome: bars.reduce((a, b) => a + b.income, 0),
        periodExpense: bars.reduce((a, b) => a + b.expense, 0),
        bars,
        latest: latestTransactions(db, 2),
        pendingCaptures: pendingCaptures(db).length,
      };
    },
  });
}

export type DayGroup = { day: string; net: number; items: TransactionView[] };

export function useMovements(month: YearMonth, kind: Kind | undefined, search: string) {
  return useQuery({
    queryKey: [DATA, 'movements', ymKey(month), kind ?? 'all', search],
    queryFn: () => {
      const db = getDb();
      const range = monthRange(month);
      const items = listTransactions(db, range, { kind, search });
      const groups: DayGroup[] = [];
      for (const t of items) {
        const day = dayKey(t.occurredAt);
        let g = groups[groups.length - 1];
        if (!g || g.day !== day) groups.push((g = { day, net: 0, items: [] }));
        g.items.push(t);
        g.net += t.kind === 'income' ? t.amountCents : -t.amountCents;
      }
      return { groups, totals: sumsInRange(db, range), count: items.length };
    },
  });
}

export function useTransactionDetail(id: string | undefined) {
  return useQuery({
    queryKey: [DATA, 'tx', id],
    enabled: !!id,
    queryFn: () => {
      const db = getDb();
      const tx = getTransaction(db, id!);
      if (!tx || tx.deletedAt) return null;
      const d = new Date(Number(tx.occurredAt.slice(0, 4)), Number(tx.occurredAt.slice(5, 7)) - 1, 1);
      const range = monthRange({ year: d.getFullYear(), month: d.getMonth() });
      const spent = categorySpent(db, tx.categoryId, range);
      const limit = effectiveBudget(listBudgetRows(db), tx.categoryId, range.end);
      const rec = tx.recurrenceId ? getRecurrence(db, tx.recurrenceId) : undefined;
      return { tx, spent, limit, status: budgetStatus(spent, limit, 0), rule: rec?.active ? rec.rule : null };
    },
  });
}

export function useStats(month: YearMonth, kind: Kind) {
  return useQuery({
    queryKey: [DATA, 'stats', ymKey(month), kind],
    queryFn: () => {
      const db = getDb();
      const range = monthRange(month);
      const prevRange = monthRange(addMonths(month, -1));
      const totals = categoryTotals(db, range, kind);
      const total = totals.reduce((a, t) => a + t.total, 0);
      const prevTotal = kind === 'expense' ? sumsInRange(db, prevRange).expense : sumsInRange(db, prevRange).income;
      const budgets = listBudgetRows(db);
      const slices = donutSlices(totals);
      const cats = listCategories(db, kind, true);
      const rows = slices.map((s) => {
        const limit = kind === 'expense' && s.categoryIds.length === 1 ? effectiveBudget(budgets, s.categoryIds[0], range.end) : null;
        return { ...s, icon: cats.find((c) => c.id === s.categoryIds[0])?.icon ?? 'dots', status: budgetStatus(s.total, limit, total) };
      });
      const globalLimit = kind === 'expense' ? effectiveBudget(budgets, null, range.end) : null;
      return {
        total,
        prevTotal,
        change: monthOverMonth(total, prevTotal),
        rows,
        global: globalLimit ? budgetStatus(total, globalLimit, total) : null,
      };
    },
  });
}

export function useCategories(kind?: Kind, includeArchived = false) {
  return useQuery({
    queryKey: [DATA, 'categories', kind ?? 'all', includeArchived],
    queryFn: () => listCategories(getDb(), kind, includeArchived),
  });
}

export function useCategoryBudgets(month: YearMonth) {
  return useQuery({
    queryKey: [DATA, 'category-budgets', ymKey(month)],
    queryFn: () => {
      const rows = listBudgetRows(getDb());
      const end = monthRange(month).end;
      return { rows, end, global: effectiveBudget(rows, null, end) };
    },
  });
}

export function useMostUsedCategory(kind: Kind) {
  return useQuery({
    queryKey: [DATA, 'most-used', kind],
    queryFn: () => mostUsedCategoryId(getDb(), kind),
  });
}

export function useSettings() {
  return useQuery({
    queryKey: [DATA, 'settings'],
    queryFn: () => {
      const db = getDb();
      return { ...getSettings(db), account: getMainAccount(db) };
    },
  });
}

export function useWalletData() {
  return useQuery({
    queryKey: [DATA, 'wallet'],
    queryFn: () => {
      const db = getDb();
      return { rules: listRules(db), captures: listCaptures(db, 30), pending: pendingCaptures(db) };
    },
  });
}
