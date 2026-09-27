import { create } from 'zustand';
import type { BackupFile, BackupSummary } from '@/domain/backup';

/** Copia elegida y ya validada, a la espera de que el usuario confirme en el panel Importar. */
type PendingImport = { name: string; backup: BackupFile; summary: BackupSummary };

export const useImport = create<{ pending: PendingImport | null; set: (p: PendingImport | null) => void }>((set) => ({
  pending: null,
  set: (pending) => set({ pending }),
}));
