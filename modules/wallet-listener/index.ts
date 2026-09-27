import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';
import { Platform } from 'react-native';

// Puente con el servicio nativo de Android que lee los avisos de pago de Google Wallet.
// Solo existe en Android con un development build: en web, iPhone o Expo Go `available` es false.

export type CaptureEvent = {
  captureId: string;
  amountCents: number | null;
  merchant: string | null;
  /** 'saved' si se guardó solo con una regla segura; 'pending' si hay que confirmarlo. */
  status: 'saved' | 'pending';
  transactionId: string | null;
};

type NativeModule = {
  isPermissionGranted(): boolean;
  openPermissionSettings(): void;
  addListener(event: 'onCapture', cb: (e: CaptureEvent) => void): EventSubscription;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeModule>('WalletListener') : null;

export const available = !!native;

export function isPermissionGranted(): boolean {
  return native?.isPermissionGranted() ?? false;
}

/** Abre «Acceso a notificaciones» de Android para dar el permiso una sola vez. */
export function openPermissionSettings(): void {
  native?.openPermissionSettings();
}

export function addCaptureListener(cb: (e: CaptureEvent) => void): EventSubscription | null {
  return native?.addListener('onCapture', cb) ?? null;
}
