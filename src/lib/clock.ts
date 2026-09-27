import { toLocalIso } from '@/domain/dates';

/** Punto único para la hora actual: las pruebas pueden fijarla con jest.useFakeTimers(). */
export function now(): Date {
  return new Date();
}

export function nowIso(): string {
  return toLocalIso(now());
}
