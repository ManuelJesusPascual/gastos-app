import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/store/app';
import { Text } from './Text';
import { useTheme } from './useTheme';

/** Aviso flotante con acción opcional («Deshacer» durante 5 s). */
export function Toast() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useApp((s) => s.toast);
  const hide = useApp((s) => s.hideToast);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => hide(toast.id), toast.durationMs);
    return () => clearTimeout(id);
  }, [toast, hide]);

  if (!toast) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 104 }}
      accessibilityLiveRegion="polite"
    >
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingLeft: 18, paddingRight: 8, borderRadius: 18,
          backgroundColor: t.ink, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6,
        }}
      >
        <Text size={14} weight="medium" color={t.bg} style={{ flex: 1, paddingVertical: 10 }}>
          {toast.message}
        </Text>
        {toast.actionLabel && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              toast.onAction?.();
              hide(toast.id);
            }}
            style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}
          >
            <Text size={14} weight="bold" color={t.soft}>
              {toast.actionLabel}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
