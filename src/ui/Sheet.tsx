import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconButton } from "./Button";
import { Text } from "./Text";
import { useTheme } from "./useTheme";

type SheetProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Barra fija abajo (botón Guardar…). */
  footer?: ReactNode;
  /** Distancia desde arriba en la que empieza el panel. */
  top?: number;
};

/**
 * Panel inferior del diseño sobre un fondo oscuro. Se cierra tocando el fondo, con la X
 * o deslizando hacia abajo desde el asa o el título.
 */
export function Sheet({
  title,
  onClose,
  children,
  footer,
  top = 130,
}: SheetProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [dy] = useState(() => new Animated.Value(0));
  // Se recrea si cambia onClose; durante el gesto no hay renders (dy es un Animated.Value).
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => dy.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 120 || g.vy > 1.2) {
            Animated.timing(dy, {
              toValue: Dimensions.get("window").height,
              duration: 180,
              useNativeDriver: true,
            }).start(() => onClose());
          } else {
            Animated.spring(dy, { toValue: 0, useNativeDriver: true }).start();
          }
        },
      }),
    [dy, onClose],
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.scrim + "E6" }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
        onPress={onClose}
        style={{ height: Math.max(top, insets.top + 40) }}
      />
      <Animated.View
        accessibilityViewIsModal
        style={{
          flex: 1,
          backgroundColor: t.surface,
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          transform: [{ translateY: dy }],
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <View
            {...pan.panHandlers}
            style={{ paddingHorizontal: 20, paddingTop: 12, gap: 12 }}
          >
            <View
              style={{
                alignSelf: "center",
                width: 44,
                height: 5,
                borderRadius: 3,
                backgroundColor: t.line,
              }}
            />
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text size={22} weight="bold" accessibilityRole="header">
                {title}
              </Text>
              <IconButton
                icon="close"
                label="Cerrar"
                onPress={onClose}
                background={t.bg}
              />
            </View>
          </View>
          <View style={{ flex: 1 }}>{children}</View>
          {footer && (
            <View
              style={{
                paddingHorizontal: 20,
                paddingTop: 8,
                paddingBottom: Math.max(insets.bottom, 12) + 22,
              }}
            >
              {footer}
            </View>
          )}
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
}

/** El mismo panel dentro de un Modal, para selectores dentro de una pantalla. */
export function ModalSheet({
  visible,
  ...props
}: SheetProps & { visible: boolean }) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={props.onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <FadeIn>
        <Sheet top={props.top ?? 260} {...props} />
      </FadeIn>
    </Modal>
  );
}

function FadeIn({ children }: { children: ReactNode }) {
  const [o] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(o, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }, [o]);
  return (
    <Animated.View style={{ flex: 1, opacity: o }}>{children}</Animated.View>
  );
}
