import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/** Lo único que la app usa de la suscripción a eventos nativos. */
type EventSubscription = { remove(): void };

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
  isServiceConnected(): boolean;
  requestRebind(): void;
  openPermissionSettings(): void;
  addListener(event: 'onCapture', cb: (e: CaptureEvent) => void): EventSubscription;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeModule>('WalletListener') : null;

export const available = !!native;

export function isPermissionGranted(): boolean {
  return native?.isPermissionGranted() ?? false;
}

/** Si Android tiene enlazado ahora mismo el servicio que lee los avisos. */
export function isServiceConnected(): boolean {
  return native?.isServiceConnected() ?? false;
}

/** Pide a Android que vuelva a enlazar el servicio (se pierde tras instalar una versión nueva encima). */
export function requestRebind(): void {
  if (isPermissionGranted()) native?.requestRebind();
}

/** Abre «Acceso a notificaciones» de Android para dar el permiso una sola vez. */
export function openPermissionSettings(): void {
  native?.openPermissionSettings();
}

export function addCaptureListener(cb: (e: CaptureEvent) => void): EventSubscription | null {
  return native?.addListener('onCapture', cb) ?? null;
}
