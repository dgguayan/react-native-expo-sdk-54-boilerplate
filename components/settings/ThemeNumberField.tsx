import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";

import { useAppTheme } from "@/providers/ThemeProvider";

interface ThemeNumberFieldProps {
  disabled?: boolean;
  label: string;
  maximum: number;
  minimum: number;
  onChange: (value: number) => void;
  step?: number;
  value: number;
}

export function ThemeNumberField({
  disabled = false,
  label,
  maximum,
  minimum,
  onChange,
  step = 1,
  value,
}: ThemeNumberFieldProps) {
  const { colors, tokens } = useAppTheme();
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [focused, value]);

  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const normalized =
      Math.round(Math.min(maximum, Math.max(minimum, parsed)) / step) * step;
    setDraft(String(normalized));
    onChange(normalized);
  };

  return (
    <View style={{ minWidth: 120, flex: 1, gap: 5 }}>
      <Text
        style={{
          color: colors.foreground,
          fontSize: 12,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
      <View
        style={{
          minHeight: 42,
          flexDirection: "row",
          alignItems: "center",
          borderWidth: tokens.borders.thin,
          borderColor: focused ? colors.inputFocus : colors.inputBorder,
          borderRadius: tokens.radii.sm,
          backgroundColor: disabled ? colors.inputDisabled : colors.input,
          paddingHorizontal: tokens.spacing.sm,
        }}
      >
        <TextInput
          accessibilityLabel={label}
          editable={!disabled}
          inputMode="decimal"
          keyboardType="decimal-pad"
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
            fontSize: 13,
            paddingVertical: 9,
          }}
          value={draft}
        />
        <Text style={{ color: colors.foregroundSubtle, fontSize: 10 }}>
          {minimum}–{maximum}
        </Text>
      </View>
    </View>
  );
}
