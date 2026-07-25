import "../global.css";

import * as SplashScreen from "expo-splash-screen";
import {
  Stack,
  type ErrorBoundaryProps,
  useGlobalSearchParams,
  usePathname,
  useRouter,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { Pressable, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import { AppLoadingScreen } from "@/components/feedback/AppLoadingScreen";
import { colorPalettes, radii, spacing } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/providers/AuthProvider";
import { AppThemeProvider, useAppTheme } from "@/providers/ThemeProvider";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigator() {
  const { isPasswordRecoveryActive, loading, session } = useAuth();
  const { isReady: themeReady, resolvedTheme } = useAppTheme();
  const pathname = usePathname();
  const router = useRouter();
  const recoveryParameters = useGlobalSearchParams<{
    "#": string;
    access_token?: string;
    code?: string;
    error?: string;
    error_code?: string;
    error_description?: string;
    refresh_token?: string;
    type?: string;
  }>();
  const recoveryRedirectedRef = useRef(false);
  const hasRecoveryCredentials = Boolean(
    recoveryParameters["#"] ||
      recoveryParameters.access_token ||
      recoveryParameters.code ||
      recoveryParameters.error ||
      recoveryParameters.error_code ||
      recoveryParameters.error_description ||
      recoveryParameters.refresh_token ||
      recoveryParameters.type,
  );

  useEffect(() => {
    if (themeReady) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [themeReady]);

  useEffect(() => {
    if (!isPasswordRecoveryActive) {
      recoveryRedirectedRef.current = false;
      return;
    }
    if (pathname === "/reset-password") {
      recoveryRedirectedRef.current = true;
      if (hasRecoveryCredentials) {
        // Expo Router represents a URL hash as the special `#` parameter.
        // Clearing parameters through Router keeps its state and browser
        // history synchronized, including static web hydration.
        router.setParams({
          "#": "",
          access_token: undefined,
          code: undefined,
          error: undefined,
          error_code: undefined,
          error_description: undefined,
          refresh_token: undefined,
          type: undefined,
        });
      }
      return;
    }

    if (recoveryRedirectedRef.current) return;
    recoveryRedirectedRef.current = true;
    // This transition also removes PKCE/implicit credentials from a fallback
    // Site URL that landed on another route.
    router.replace("/reset-password");
  }, [
    hasRecoveryCredentials,
    isPasswordRecoveryActive,
    pathname,
    router,
  ]);

  if (!themeReady) return null;
  if (loading && !isPasswordRecoveryActive) return <AppLoadingScreen />;

  return (
    <>
      <StatusBar style={resolvedTheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="reset-password" />
        <Stack.Protected guard={!session && !isPasswordRecoveryActive}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected
          guard={Boolean(session) && !isPasswordRecoveryActive}
        >
          <Stack.Screen name="(protected)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppThemeProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </AppThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const scheme = useColorScheme() ?? "light";
  const colors = colorPalettes[scheme];
  const responsive = useResponsiveLayout();

  return (
    <SafeAreaView
      accessibilityRole="alert"
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.background,
        padding: responsive.isCompact ? spacing.md : spacing.xl,
      }}
    >
      <Text
        style={{ color: colors.foreground, fontSize: responsive.isCompact ? 20 : 22, fontWeight: "700", textAlign: "center" }}
      >
        Something went wrong
      </Text>
      <Text
        style={{
          maxWidth: 460,
          marginTop: spacing.sm,
          color: colors.foregroundMuted,
          fontSize: 14,
          lineHeight: 21,
          textAlign: "center",
        }}
      >
        {error.message || "An unexpected error interrupted this screen."}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={retry}
        style={({ pressed }) => ({
          minHeight: 44,
          marginTop: spacing.lg,
          justifyContent: "center",
          borderRadius: radii.md,
          backgroundColor: colors.primary,
          paddingHorizontal: spacing.lg,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text style={{ color: colors.primaryForeground, fontSize: 14, fontWeight: "600" }}>
          Try again
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}
