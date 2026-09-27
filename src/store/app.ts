import { create } from 'zustand';
import { ymOf, type YearMonth } from '@/domain/dates';
import type { PeriodKind } from '@/domain/periods';
import type { ThemeName } from '@/ui/theme';

export type Toast = { id: number; message: string; actionLabel?: string; onAction?: () => void; durationMs: number };

type AppState = {
  theme: ThemeName;
  setTheme: (t: ThemeName) => void;
  /** Mes elegido en Inicio; lo comparten Movimientos y Estadísticas. */
  month: YearMonth;
  setMonth: (m: YearMonth) => void;
  period: PeriodKind;
  setPeriod: (p: PeriodKind) => void;
  toast: Toast | null;
  showToast: (t: Omit<Toast, 'id' | 'durationMs'> & { durationMs?: number }) => void;
  hideToast: (id: number) => void;
  locked: boolean;
  setLocked: (v: boolean) => void;
};

let toastSeq = 0;

export const useApp = create<AppState>((set) => ({
  theme: 'salvia',
  setTheme: (theme) => set({ theme }),
  month: ymOf(new Date()),
  setMonth: (month) => set({ month }),
  period: 'mes',
  setPeriod: (period) => set({ period }),
  toast: null,
  showToast: (t) => set({ toast: { durationMs: 5000, ...t, id: ++toastSeq } }),
  hideToast: (id) => set((s) => (s.toast?.id === id ? { toast: null } : s)),
  locked: false,
  setLocked: (locked) => set({ locked }),
}));
