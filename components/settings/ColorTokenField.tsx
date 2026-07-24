import { Ionicons } from "@expo/vector-icons";
import { createElement, useEffect, useMemo, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";

import { formatThemeTokenLabel } from "@/constants/theme-config";
import {
  convertColor,
  isValidThemeColor,
  parseColor,
  type ColorFormat,
} from "@/lib/color-utils";
import { useAppTheme } from "@/providers/ThemeProvider";

const quickColors = [
  "#09090B",
  "#FFFFFF",
  "#4F46E5",
  "#2563EB",
  "#0F766E",
  "#15803D",
  "#B45309",
  "#DC2626",
  "#71717A",
] as const;

interface ColorTokenFieldProps {
  defaultValue: string;
  disabled?: boolean;
  label: string;
  onChange: (value: string) => void;
  value: string;
}

export function ColorTokenField({
  defaultValue,
  disabled = false,
  label,
  onChange,
  value,
}: ColorTokenFieldProps) {
  const { colors, tokens } = useAppTheme();
  const [format, setFormat] = useState<ColorFormat>("hex");
  const [draft, setDraft] = useState(value);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const formattedValue = useMemo(
    () => convertColor(value, format) ?? value,
    [format, value],
  );
  const valid = isValidThemeColor(draft);
  const nativePickerValue = convertColor(value, "hex")?.slice(0, 7);

  useEffect(() => {
    setDraft(formattedValue);
  }, [formattedValue]);

  const commit = () => {
    if (!isValidThemeColor(draft)) return;
    const normalized = convertColor(draft, format) ?? draft.trim();
    setDraft(normalized);
    onChange(normalized);
  };

  return (
    <View
      style={{
        minWidth: 0,
        gap: tokens.spacing.xs,
        borderWidth: tokens.borders.thin,
        borderColor: focused ? colors.focusRing : colors.border,
        borderRadius: tokens.radii.md,
        backgroundColor: colors.surface,
        padding: tokens.spacing.sm,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing.xs,
        }}
      >
        <Pressable
          accessibilityLabel={`Open ${label} color picker`}
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => setPickerOpen((open) => !open)}
          style={({ pressed }) => ({
            width: 34,
            height: 34,
            flexShrink: 0,
            borderWidth: tokens.borders.strong,
            borderColor: colors.borderStrong,
            borderRadius: tokens.radii.sm,
            backgroundColor: value,
            opacity: pressed ? 0.72 : disabled ? 0.5 : 1,
          })}
        />
        <View style={{ minWidth: 0, flex: 1 }}>
          <Text
            numberOfLines={1}
            style={{
              color: colors.foreground,
              fontSize: 12,
              fontWeight: "600",
            }}
          >
            {formatThemeTokenLabel(label)}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              marginTop: 2,
              color: valid ? colors.foregroundMuted : colors.danger,
              fontSize: 10,
            }}
          >
            {valid ? label : "Enter a valid HEX, RGB, or HSL color"}
          </Text>
        </View>
        <Pressable
          accessibilityLabel={`Reset ${label}`}
          accessibilityRole="button"
          disabled={disabled || value === defaultValue}
          onPress={() => onChange(defaultValue)}
          style={({ pressed }) => ({
            width: 32,
            height: 32,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: tokens.radii.sm,
            opacity:
              disabled || value === defaultValue ? 0.32 : pressed ? 0.65 : 1,
          })}
        >
          <Ionicons
            color={colors.foregroundMuted}
            name="arrow-undo-outline"
            size={16}
          />
        </Pressable>
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing.xs,
        }}
      >
        <View
          style={{
            minWidth: 0,
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            borderWidth: tokens.borders.thin,
            borderColor: valid ? colors.inputBorder : colors.danger,
            borderRadius: tokens.radii.sm,
            backgroundColor: disabled ? colors.inputDisabled : colors.input,
            paddingHorizontal: tokens.spacing.xs,
          }}
        >
          <TextInput
            accessibilityLabel={`${formatThemeTokenLabel(label)} color value`}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!disabled}
            onBlur={() => {
              setFocused(false);
              commit();
            }}
            onChangeText={setDraft}
            onFocus={() => setFocused(true)}
            onSubmitEditing={commit}
            selectTextOnFocus
            style={{
              minWidth: 0,
              flex: 1,
              color: colors.inputForeground,
              fontFamily: tokens.typography.mono,
              fontSize: 11,
              paddingVertical: 9,
            }}
            value={draft}
          />
          {Platform.OS === "web" && nativePickerValue
            ? createElement("input", {
                "aria-label": `${formatThemeTokenLabel(label)} native picker`,
                disabled,
                onChange: (event) => {
                  const nextValue = (
                    event as unknown as { target: { value: string } }
                  ).target.value;
                  onChange(nextValue.toUpperCase());
                },
                style: {
                  width: 28,
                  height: 28,
                  border: 0,
                  padding: 0,
                  cursor: disabled ? "not-allowed" : "pointer",
                  background: "transparent",
                },
                type: "color",
                value: nativePickerValue,
              })
            : null}
        </View>
        <View
          style={{
            flexDirection: "row",
            borderRadius: tokens.radii.sm,
            backgroundColor: colors.surfaceMuted,
            padding: 2,
          }}
        >
          {(["hex", "rgb", "hsl"] as const).map((option) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: option === format }}
              disabled={disabled}
              onPress={() => setFormat(option)}
              style={{
                minHeight: 30,
                justifyContent: "center",
                borderRadius: tokens.radii.sm,
                backgroundColor:
                  option === format ? colors.surface : "transparent",
                paddingHorizontal: 7,
              }}
            >
              <Text
                style={{
                  color:
                    option === format
                      ? colors.foreground
                      : colors.foregroundMuted,
                  fontSize: 9,
                  fontWeight: "700",
                  textTransform: "uppercase",
                }}
              >
                {option}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {pickerOpen ? (
        <View
          accessibilityLabel={`${formatThemeTokenLabel(label)} quick colors`}
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing.xs,
          }}
        >
          {quickColors.map((quickColor) => (
            <Pressable
              key={quickColor}
              accessibilityLabel={`Use ${quickColor}`}
              accessibilityRole="button"
              disabled={disabled}
              onPress={() => {
                const parsed = parseColor(quickColor);
                if (parsed) onChange(convertColor(quickColor, format) ?? quickColor);
                setPickerOpen(false);
              }}
              style={({ pressed }) => ({
                width: 30,
                height: 30,
                borderWidth:
                  value.toUpperCase() === quickColor
                    ? tokens.borders.strong
                    : tokens.borders.thin,
                borderColor:
                  value.toUpperCase() === quickColor
                    ? colors.focusRing
                    : colors.borderStrong,
                borderRadius: tokens.radii.full,
                backgroundColor: quickColor,
                opacity: pressed ? 0.68 : 1,
              })}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
