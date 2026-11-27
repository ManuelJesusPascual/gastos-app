/**
 * Para tareas en segundo plano que no deben interrumpir al usuario (recurrentes, recordatorio):
 * el fallo queda en la consola y en logcat en lugar de perderse.
 */
export const logError = (where: string) => (e: unknown) => {
  console.warn(`[gastos] ${where}:`, e);
};
