import type { PropsWithChildren, ReactNode } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "@/components/ui/IconButton";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useAppTheme } from "@/providers/ThemeProvider";

interface AdministrationModalProps {
  description?: string;
  footer?: ReactNode;
  onClose: () => void;
  title: string;
  visible: boolean;
  width?: number;
}

export function AdministrationModal({
  children,
  description,
  footer,
  onClose,
  title,
  visible,
  width = 760,
}: PropsWithChildren<AdministrationModalProps>) {
  const { colors, shadows, tokens } = useAppTheme();
  const responsive = useResponsiveLayout();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      animationType={Platform.OS === "web" ? "fade" : "slide"}
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        style={{
          flex: 1,
          justifyContent: responsive.isMobile ? "flex-end" : "center",
          paddingHorizontal: responsive.isMobile ? 0 : tokens.spacing.lg,
          paddingTop: Math.max(insets.top, tokens.spacing.md),
        }}
      >
        <Pressable
          accessibilityLabel="Close dialog"
          accessible={false}
          onPress={onClose}
          style={{
            ...StyleSheet.absoluteFillObject,
            backgroundColor: colors.overlay,
          }}
        />

        <View
          style={[
            {
              width: "100%",
              maxWidth: width,
              maxHeight: responsive.isMobile
                ? "94%"
                : "88%",
              alignSelf: "center",
              overflow: "hidden",
              borderWidth: tokens.borders.thin,
              borderColor: colors.border,
              borderTopLeftRadius: tokens.radii.xl,
              borderTopRightRadius: tokens.radii.xl,
              borderBottomLeftRadius: responsive.isMobile ? 0 : tokens.radii.xl,
              borderBottomRightRadius: responsive.isMobile ? 0 : tokens.radii.xl,
              backgroundColor: colors.surfaceElevated,
              paddingBottom: responsive.isMobile ? insets.bottom : 0,
            },
            shadows.surface,
          ]}
        >
          <View
            style={{
              minHeight: 64,
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing.sm,
              borderBottomWidth: tokens.borders.thin,
              borderBottomColor: colors.border,
              paddingHorizontal: responsive.isCompact
                ? tokens.spacing.md
                : tokens.spacing.lg,
              paddingVertical: tokens.spacing.sm,
            }}
          >
            <View style={{ minWidth: 0, flex: 1 }}>
              <Text
                accessibilityRole="header"
                style={{
                  color: colors.foreground,
                  fontSize: 17,
                  fontWeight: "700",
                }}
              >
                {title}
              </Text>
              {description ? (
                <Text
                  style={{
                    marginTop: 3,
                    color: colors.foregroundMuted,
                    fontSize: 12,
                    lineHeight: 17,
                  }}
                >
                  {description}
                </Text>
              ) : null}
            </View>
            <IconButton icon="close" label="Close dialog" onPress={onClose} />
          </View>

          <ScrollView
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: responsive.isCompact
                ? tokens.spacing.md
                : tokens.spacing.lg,
            }}
          >
            {children}
          </ScrollView>

          {footer ? (
            <View
              style={{
                flexDirection: responsive.isCompact ? "column-reverse" : "row",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: tokens.spacing.sm,
                borderTopWidth: tokens.borders.thin,
                borderTopColor: colors.border,
                backgroundColor: colors.surface,
                paddingHorizontal: responsive.isCompact
                  ? tokens.spacing.md
                  : tokens.spacing.lg,
                paddingVertical: tokens.spacing.md,
              }}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
