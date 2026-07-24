import { Ionicons } from "@expo/vector-icons";
import { useState, type ComponentProps } from "react";
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  type StyleProp,
  Text,
  type ViewStyle,
} from "react-native";

import { InlineIconLabel, inlineStyles } from "@/components/ui/Inline";
import { useAppTheme } from "@/providers/ThemeProvider";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  fullWidth?: boolean;
  icon?: ComponentProps<typeof Ionicons>["name"];
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  title: string;
  variant?: ButtonVariant;
}

export function Button({
  disabled,
  fullWidth = false,
  icon,
  loading = false,
  style,
  title,
  variant = "primary",
  ...pressableProps
}: ButtonProps) {
  const { colors, tokens } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const isDisabled = disabled || loading;

  const palette = {
    primary: {
      background: colors.buttonPrimary,
      active: colors.buttonPrimaryActive,
      border: colors.buttonPrimaryBorder,
      disabled: colors.buttonPrimaryDisabled,
      disabledForeground: colors.buttonPrimaryDisabledForeground,
      foreground: colors.buttonPrimaryForeground,
      hover: colors.buttonPrimaryHover,
    },
    secondary: {
      background: colors.buttonSecondary,
      active: colors.buttonSecondaryActive,
      border: colors.buttonSecondaryBorder,
      disabled: colors.buttonSecondaryDisabled,
      disabledForeground: colors.buttonSecondaryDisabledForeground,
      foreground: colors.buttonSecondaryForeground,
      hover: colors.buttonSecondaryHover,
    },
    outline: {
      background: colors.buttonOutline,
      active: colors.buttonOutlineActive,
      border: colors.buttonOutlineBorder,
      disabled: colors.buttonSecondaryDisabled,
      disabledForeground: colors.buttonSecondaryDisabledForeground,
      foreground: colors.buttonOutlineForeground,
      hover: colors.buttonOutlineHover,
    },
    ghost: {
      background: colors.buttonGhost,
      active: colors.buttonGhostActive,
      border: colors.buttonGhostBorder,
      disabled: colors.buttonGhost,
      disabledForeground: colors.disabledForeground,
      foreground: colors.buttonGhostForeground,
      hover: colors.buttonGhostHover,
    },
    danger: {
      background: colors.buttonDanger,
      active: colors.buttonDangerActive,
      border: colors.buttonDangerBorder,
      disabled: colors.buttonDangerDisabled,
      disabledForeground: colors.buttonDangerDisabledForeground,
      foreground: colors.buttonDangerForeground,
      hover: colors.buttonDangerHover,
    },
  }[variant];
  const contentColor = isDisabled
    ? palette.disabledForeground
    : palette.foreground;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onBlur={() => setFocused(false)}
      onFocus={() => setFocused(true)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        {
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          flexWrap: "nowrap",
          gap: tokens.spacing.xs,
          paddingHorizontal: tokens.spacing.md,
          paddingVertical: 10,
          borderRadius: tokens.radii.md,
          borderWidth: tokens.borders.thin,
          borderColor: focused ? colors.focusRing : palette.border,
          backgroundColor: isDisabled
            ? palette.disabled
            : pressed
              ? palette.active
              : hovered
                ? palette.hover
                : palette.background,
          opacity: pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
          ...(fullWidth ? { width: "100%" } : null),
        },
        style,
      ]}
      {...pressableProps}
    >
      {loading ? (
        <ActivityIndicator color={contentColor} size="small" />
      ) : (
        <>
          {icon ? (
            <InlineIconLabel
              color={contentColor}
              icon={icon}
              label={title}
              labelStyle={{ fontSize: 14, fontWeight: "600", lineHeight: 20 }}
            />
          ) : (
            <Text
              ellipsizeMode="tail"
              numberOfLines={1}
              style={[
                inlineStyles.label,
                {
                  color: contentColor,
                  fontSize: 14,
                  fontWeight: "600",
                  lineHeight: 20,
                },
              ]}
            >
              {title}
            </Text>
          )}
        </>
      )}
    </Pressable>
  );
}
