import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import {
  pickAndUploadBrandingAsset,
  type BrandingAssetKind,
} from "@/lib/branding-assets";
import { useAppTheme } from "@/providers/ThemeProvider";

interface BrandingAssetFieldProps {
  description: string;
  disabled?: boolean;
  kind: BrandingAssetKind;
  label: string;
  onChange: (url: string | null) => void;
  value: string | null;
}

export function BrandingAssetField({
  description,
  disabled = false,
  kind,
  label,
  onChange,
  value,
}: BrandingAssetFieldProps) {
  const { colors, tokens } = useAppTheme();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async () => {
    if (disabled || uploading) return;
    setUploading(true);
    setError(null);
    const result = await pickAndUploadBrandingAsset(kind);
    setUploading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.url) onChange(result.url);
  };

  return (
    <View
      style={{
        minWidth: 0,
        flex: 1,
        gap: tokens.spacing.sm,
        borderWidth: tokens.borders.thin,
        borderColor: error ? colors.danger : colors.border,
        borderRadius: tokens.radii.md,
        backgroundColor: colors.surface,
        padding: tokens.spacing.sm,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing.sm,
        }}
      >
        <View
          style={{
            width: kind === "favicon" ? 48 : 72,
            height: 48,
            flexShrink: 0,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            borderWidth: tokens.borders.thin,
            borderColor: colors.border,
            borderRadius: tokens.radii.sm,
            backgroundColor: colors.surfaceMuted,
          }}
        >
          {value ? (
            <Image
              accessibilityLabel={`${label} preview`}
              contentFit="contain"
              source={value}
              style={{ width: "86%", height: "86%" }}
              transition={150}
            />
          ) : (
            <Ionicons
              color={colors.foregroundSubtle}
              name="image-outline"
              size={22}
            />
          )}
        </View>
        <View style={{ minWidth: 0, flex: 1 }}>
          <Text
            style={{
              color: colors.foreground,
              fontSize: 13,
              fontWeight: "600",
            }}
          >
            {label}
          </Text>
          <Text
            style={{
              marginTop: 3,
              color: error ? colors.danger : colors.foregroundMuted,
              fontSize: 11,
              lineHeight: 16,
            }}
          >
            {error ?? description}
          </Text>
        </View>
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing.xs,
        }}
      >
        <Pressable
          accessibilityRole="button"
          disabled={disabled || uploading}
          onPress={() => void handleUpload()}
          style={({ pressed }) => ({
            minHeight: 38,
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: tokens.spacing.xs,
            borderWidth: tokens.borders.thin,
            borderColor: colors.buttonSecondaryBorder,
            borderRadius: tokens.radii.sm,
            backgroundColor: pressed
              ? colors.buttonSecondaryActive
              : colors.buttonSecondary,
            opacity: disabled ? 0.5 : 1,
          })}
        >
          {uploading ? (
            <ActivityIndicator
              color={colors.buttonSecondaryForeground}
              size="small"
            />
          ) : (
            <Ionicons
              color={colors.buttonSecondaryForeground}
              name="cloud-upload-outline"
              size={16}
            />
          )}
          <Text
            numberOfLines={1}
            style={{
              color: colors.buttonSecondaryForeground,
              fontSize: 12,
              fontWeight: "600",
            }}
          >
            {value ? "Replace" : "Upload"}
          </Text>
        </Pressable>
        {value ? (
          <Pressable
            accessibilityLabel={`Remove ${label}`}
            accessibilityRole="button"
            disabled={disabled || uploading}
            onPress={() => onChange(null)}
            style={({ pressed }) => ({
              width: 38,
              height: 38,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: tokens.radii.sm,
              backgroundColor: pressed
                ? colors.dangerSoft
                : colors.surfaceMuted,
            })}
          >
            <Ionicons
              color={colors.danger}
              name="trash-outline"
              size={16}
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
