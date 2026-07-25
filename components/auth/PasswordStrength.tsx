import { Text, View } from "react-native";

import {
  Inline,
  InlineIcon,
  inlineStyles,
} from "@/components/ui/Inline";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { PasswordEvaluation } from "@/lib/auth-validation";
import { useAppTheme } from "@/providers/ThemeProvider";

interface PasswordStrengthProps {
  evaluation: PasswordEvaluation;
}

export function PasswordStrength({ evaluation }: PasswordStrengthProps) {
  const { colors, tokens } = useAppTheme();
  const strengthColor = {
    "very-weak": colors.danger,
    weak: colors.warning,
    fair: colors.info,
    good: colors.brand,
    strong: colors.success,
  }[evaluation.strength.id];

  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ gap: tokens.spacing.sm }}
    >
      <View style={{ gap: tokens.spacing.xs }}>
        <Inline style={{ justifyContent: "space-between" }}>
          <Text
            style={{
              color: colors.foregroundMuted,
              fontSize: 12,
              fontWeight: "500",
            }}
          >
            Password strength
          </Text>
          <Text
            style={{
              color: strengthColor,
              fontSize: 12,
              fontWeight: "700",
            }}
          >
            {evaluation.strength.label}
          </Text>
        </Inline>
        <ProgressBar
          accessibilityLabel={`Password strength: ${evaluation.strength.label}`}
          color={strengthColor}
          value={evaluation.strength.value}
        />
      </View>

      <View style={{ gap: tokens.spacing.xxs }}>
        {evaluation.requirements.map((requirement) => (
          <Inline
            accessibilityLabel={`${requirement.met ? "Met" : "Not met"}: ${requirement.label}`}
            accessible
            gap={tokens.spacing.xs}
            key={requirement.id}
          >
            <InlineIcon
              color={
                requirement.met
                  ? colors.success
                  : colors.foregroundSubtle
              }
              name={
                requirement.met
                  ? "checkmark-circle"
                  : "ellipse-outline"
              }
              size={16}
            />
            <Text
              style={[
                inlineStyles.fill,
                {
                  color: requirement.met
                    ? colors.foreground
                    : colors.foregroundMuted,
                  fontSize: 12,
                  lineHeight: 17,
                },
              ]}
            >
              {requirement.label}
            </Text>
          </Inline>
        ))}
      </View>
    </View>
  );
}
