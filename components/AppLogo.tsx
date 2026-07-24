import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Text, View } from "react-native";

import { Inline, inlineStyles } from "@/components/ui/Inline";
import { getThemeLogoUrl } from "@/constants/theme-config";
import { useAppTheme } from "@/providers/ThemeProvider";

interface AppLogoProps {
  compact?: boolean;
  inverse?: boolean;
}

export function AppLogo({ compact = false, inverse = false }: AppLogoProps) {
  const { branding, colors, resolvedTheme, tokens } = useAppTheme();
  const markBackground = inverse ? colors.primaryForeground : colors.primary;
  const markForeground = inverse ? colors.primary : colors.primaryForeground;
  const titleColor = inverse ? colors.primaryForeground : colors.foreground;
  const subtitleColor = inverse
    ? colors.primaryForeground
    : colors.foregroundMuted;
  const logoUrl = inverse
    ? (branding.logoLightUrl ?? branding.logoUrl)
    : getThemeLogoUrl(branding, resolvedTheme);

  return (
    <Inline gap={tokens.spacing.sm}>
      {logoUrl ? (
        <Image
          accessibilityLabel={`${branding.appName} logo`}
          contentFit="contain"
          source={logoUrl}
          style={{
            width: compact ? 36 : 42,
            height: 36,
            flexShrink: 0,
          }}
          transition={150}
        />
      ) : (
        <View
          style={[
            inlineStyles.icon,
            {
              width: 36,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: tokens.radii.md,
              backgroundColor: markBackground,
            },
          ]}
        >
          <Ionicons name="layers-outline" size={20} color={markForeground} />
        </View>
      )}
      {!compact ? (
        <View style={inlineStyles.content}>
          <Text
            numberOfLines={1}
            style={{ color: titleColor, fontSize: 15, fontWeight: "700" }}
          >
            {branding.appName}
          </Text>
          {branding.tagline ? (
            <Text
              numberOfLines={1}
              style={{
                marginTop: 1,
                color: subtitleColor,
                fontSize: 11,
                opacity: inverse ? 0.65 : 1,
              }}
            >
              {branding.tagline}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Inline>
  );
}
