import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { Platform } from 'react-native';

/** Tiempo en segundo plano tras el que se vuelve a pedir Face ID o huella. */
export const RELOCK_AFTER_MS = 60_000;

export async function biometricsAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const [hw, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
  return hw && enrolled;
}

/** Pide Face ID o huella; si falla, el sistema ofrece el código del móvil. */
export async function authenticate(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Desbloquea tus gastos',
    cancelLabel: 'Cancelar',
    disableDeviceFallback: false,
  });
  return res.success;
}

/** Con el bloqueo activo, el sistema no muestra el contenido en la vista de apps recientes. */
export async function setPrivacyScreen(enabled: boolean): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (enabled) await ScreenCapture.preventScreenCaptureAsync('lock');
    else await ScreenCapture.allowScreenCaptureAsync('lock');
  } catch {
    // Sin soporte en este dispositivo: la capa propia del LockGate sigue tapando el contenido.
  }
}
