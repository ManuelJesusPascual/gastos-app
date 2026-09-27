import { router } from 'expo-router';

/** Vuelve atrás o, si se entró directamente (un aviso, un enlace), a Inicio. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
