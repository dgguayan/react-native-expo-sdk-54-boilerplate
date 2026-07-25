import { Text, View } from "react-native";

import { Inline, InlineIcon } from "@/components/ui/Inline";
import { useAppTheme } from "@/providers/ThemeProvider";

interface AuthNoticeProps {
  message: string;
  tone: "danger" | "success" | "info";
}

export function AuthNotice({ message, tone }: AuthNoticeProps) {
  const { colors, tokens } = useAppTheme();
  const palette = {
    danger: {
      background: colors.dangerSoft,
      foreground: colors.danger,
      icon: "alert-circle-outline" as const,
    },
    info: {
      background: colors.infoSoft,
      foreground: colors.info,
      icon: "information-circle-outline" as const,
    },
    success: {
      background: colors.successSoft,
      foreground: colors.success,
      icon: "checkmark-circle-outline" as const,
    },
  }[tone];

  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole={tone === "danger" ? "alert" : undefined}
      style={{
        borderRadius: tokens.radii.md,
        backgroundColor: palette.background,
        padding: tokens.spacing.sm,
      }}
    >
      <Inline gap={tokens.spacing.xs} style={{ alignItems: "flex-start" }}>
        <InlineIcon
          color={palette.foreground}
          name={palette.icon}
          size={18}
          style={{ marginTop: 1 }}
        />
        <Text
          style={{
            flex: 1,
            minWidth: 0,
            color: palette.foreground,
            fontSize: 13,
            lineHeight: 19,
          }}
        >
          {message}
        </Text>
      </Inline>
    </View>
  );
}
