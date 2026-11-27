import {
  BricolageGrotesque_400Regular,
  BricolageGrotesque_500Medium,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/bricolage-grotesque';
import { QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router, SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { addCaptureListener, requestRebind } from '@modules/wallet-listener';
import { getDb, initDb } from '@/db/client';
import { logError } from '@/lib/log';
import { formatEuros } from '@/domain/money';
import { queryClient, invalidateAll } from '@/queries/client';
import { getSettings } from '@/repos/settings';
import { catchUp } from '@/services/actions';
import { authenticate, RELOCK_AFTER_MS, setPrivacyScreen } from '@/services/lock';
import { useApp } from '@/store/app';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { Toast } from '@/ui/Toast';
import { useTheme } from '@/ui/useTheme';

SplashScreen.preventAutoHideAsync().catch(() => {});

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
  });
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_400Regular,
    BricolageGrotesque_500Medium,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initDb()
      .then((db) => {
        const s = getSettings(db);
        useApp.getState().setTheme(s.theme);
        useApp.getState().setLocked(s.lock_enabled);
        setPrivacyScreen(s.lock_enabled);
        setReady(true);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    if (fontsLoaded && (ready || error)) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, ready, error]);

  if (error) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#EDF1EC' }}>
        <Text size={18} weight="bold" style={{ textAlign: 'center' }}>No se pudo abrir la base de datos</Text>
        <Text size={14} color="#56615A" style={{ marginTop: 8, textAlign: 'center' }}>{error}</Text>
      </View>
    );
  }
  if (!fontsLoaded || !ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AppShell />
    </QueryClientProvider>
  );
}

function AppShell() {
  const t = useTheme();
  const locked = useApp((s) => s.locked);
  const [inBackground, setInBackground] = useState(false);
  const backgroundAt = useRef<number | null>(null);

  // Recurrentes y capturas pendientes al abrir la app y al volver a ella. También se vuelve a
  // enlazar el servicio de Wallet, que Android puede soltar tras instalar una versión nueva.
  useEffect(() => {
    const reconnectWallet = () => {
      if (getSettings(getDb()).wallet_enabled) requestRebind();
    };
    reconnectWallet();
    catchUp().catch(logError('catchUp'));
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setInBackground(false);
        const since = backgroundAt.current;
        backgroundAt.current = null;
        if (since && Date.now() - since > RELOCK_AFTER_MS && getSettings(getDb()).lock_enabled) useApp.getState().setLocked(true);
        reconnectWallet();
        catchUp().catch(logError('catchUp'));
      } else if (state === 'background' || state === 'inactive') {
        setInBackground(true);
        if (backgroundAt.current === null) backgroundAt.current = Date.now();
      }
    });
    return () => sub.remove();
  }, []);

  // Pagos de Wallet capturados con la app abierta.
  useEffect(() => {
    const sub = addCaptureListener((e) => {
      invalidateAll();
      if (e.status === 'saved' && e.amountCents) {
        useApp.getState().showToast({ message: `${formatEuros(e.amountCents)} en ${e.merchant} guardado` });
      }
    });
    return () => sub?.remove();
  }, []);

  // Tocar un aviso (recordatorio) abre la pantalla que indique.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = r.notification.request.content.data?.url;
      if (typeof url === 'string') router.push(url as never);
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="nuevo" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }} />
        <Stack.Screen name="importar" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }} />
        <Stack.Screen name="movimiento/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="ajustes/categorias" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="ajustes/pagos" options={{ animation: 'slide_from_right' }} />
      </Stack>
      <Toast />
      {locked && <LockScreen />}
      {!locked && inBackground && Platform.OS === 'ios' && getSettings(getDb()).lock_enabled && <PrivacyCover />}
    </View>
  );
}

function PrivacyCover() {
  const t = useTheme();
  return <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.bg }} />;
}

/** Evita abrir dos veces el diálogo de Face ID o huella. */
let authenticating = false;

async function unlock() {
  if (authenticating) return;
  authenticating = true;
  try {
    if (await authenticate()) useApp.getState().setLocked(false);
  } finally {
    authenticating = false;
  }
}

function LockScreen() {
  const t = useTheme();
  useEffect(() => {
    if (AppState.currentState === 'active') unlock();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && unlock());
    return () => sub.remove();
  }, []);
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 20 }}>
      <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="lock" size={32} color={t.primary} />
      </View>
      <Text size={22} weight="bold">Gastos bloqueado</Text>
      <Button label="Desbloquear" onPress={unlock} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}
