import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";

import { Badge } from "@/components/ui/Badge";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useAppTheme } from "@/providers/ThemeProvider";

export function ThemePreview() {
  const { branding, colors, shadows, tokens } = useAppTheme();
  const responsive = useResponsiveLayout();

  return (
    <View
      accessibilityLabel="Live application theme preview"
      style={[
        {
          overflow: "hidden",
          borderWidth: tokens.borders.thin,
          borderColor: colors.border,
          borderRadius: tokens.radii.lg,
          backgroundColor: colors.background,
        },
        shadows.surface,
      ]}
    >
      <View
        style={{
          minHeight: 46,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: tokens.spacing.sm,
          borderBottomWidth: tokens.borders.thin,
          borderBottomColor: colors.navbarBorder,
          backgroundColor: colors.navbar,
          paddingHorizontal: tokens.spacing.md,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            minWidth: 0,
            flex: 1,
            color: colors.navbarForeground,
            fontSize: 13,
            fontWeight: "700",
          }}
        >
          {branding.shortName}
        </Text>
        <Badge label="Live preview" tone="brand" />
      </View>

      <View style={{ minHeight: 220, flexDirection: "row" }}>
        {!responsive.isCompact ? (
          <View
            style={{
              width: 132,
              gap: tokens.spacing.xs,
              borderRightWidth: tokens.borders.thin,
              borderRightColor: colors.sidebarBorder,
              backgroundColor: colors.sidebar,
              padding: tokens.spacing.sm,
            }}
          >
            {[
              ["grid-outline", "Dashboard"],
              ["folder-outline", "Projects"],
              ["people-outline", "Teams"],
            ].map(([icon, label], index) => (
              <View
                key={label}
                style={{
                  minHeight: 34,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing.xs,
                  borderRadius: tokens.radii.sm,
                  backgroundColor:
                    index === 0 ? colors.sidebarActive : "transparent",
                  paddingHorizontal: tokens.spacing.xs,
                }}
              >
                <Ionicons
                  color={
                    index === 0
                      ? colors.sidebarActiveForeground
                      : colors.sidebarMuted
                  }
                  name={icon as "grid-outline"}
                  size={15}
                />
                <Text
                  numberOfLines={1}
                  style={{
                    color:
                      index === 0
                        ? colors.sidebarActiveForeground
                        : colors.sidebarForeground,
                    fontSize: 10,
                    fontWeight: index === 0 ? "700" : "500",
                  }}
                >
                  {label}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View
          style={{
            minWidth: 0,
            flex: 1,
            gap: tokens.spacing.sm,
            padding: tokens.spacing.md,
          }}
        >
          <View>
            <Text
              style={{
                color: colors.heading,
                fontSize: 15,
                fontWeight: "700",
              }}
            >
              Welcome to {branding.appName}
            </Text>
            <Text
              style={{
                marginTop: 3,
                color: colors.foregroundMuted,
                fontSize: 10,
              }}
            >
              {branding.tagline}
            </Text>
          </View>

          <View
            style={{
              gap: tokens.spacing.xs,
              borderWidth: tokens.borders.thin,
              borderColor: colors.border,
              borderRadius: tokens.radii.md,
              backgroundColor: colors.card,
              padding: tokens.spacing.sm,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{
                  color: colors.foreground,
                  fontSize: 11,
                  fontWeight: "600",
                }}
              >
                Component sample
              </Text>
              <Badge label="On track" tone="success" />
            </View>
            <View
              style={{
                minHeight: 34,
                justifyContent: "center",
                borderWidth: tokens.borders.thin,
                borderColor: colors.inputBorder,
                borderRadius: tokens.radii.sm,
                backgroundColor: colors.input,
                paddingHorizontal: tokens.spacing.xs,
              }}
            >
              <Text style={{ color: colors.inputPlaceholder, fontSize: 10 }}>
                Input placeholder
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: tokens.spacing.xs }}>
              <View
                style={{
                  minHeight: 32,
                  justifyContent: "center",
                  borderRadius: tokens.radii.sm,
                  backgroundColor: colors.buttonPrimary,
                  paddingHorizontal: tokens.spacing.sm,
                }}
              >
                <Text
                  style={{
                    color: colors.buttonPrimaryForeground,
                    fontSize: 10,
                    fontWeight: "700",
                  }}
                >
                  Primary action
                </Text>
              </View>
              <View
                style={{
                  minHeight: 32,
                  justifyContent: "center",
                  borderWidth: tokens.borders.thin,
                  borderColor: colors.buttonSecondaryBorder,
                  borderRadius: tokens.radii.sm,
                  backgroundColor: colors.buttonSecondary,
                  paddingHorizontal: tokens.spacing.sm,
                }}
              >
                <Text
                  style={{
                    color: colors.buttonSecondaryForeground,
                    fontSize: 10,
                    fontWeight: "700",
                  }}
                >
                  Secondary
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}
