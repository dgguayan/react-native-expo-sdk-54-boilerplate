import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
  type Theme as NavigationTheme,
} from "@react-navigation/native";
import * as SystemUI from "expo-system-ui";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Platform } from "react-native";

import {
  type ApplicationThemeRecord,
  type ThemeBranding,
  type ThemeConfiguration,
  createThemeConfiguration,
  normalizeThemeConfiguration,
} from "@/constants/theme-config";
import {
  type AppColors,
  type AppThemeTokens,
  type ResolvedTheme,
  type ThemeMode,
  surfaceShadow,
} from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
  activateApplicationTheme,
  fetchApplicationTheme,
  getCachedApplicationTheme,
  initialThemeSyncState,
  saveApplicationTheme,
  subscribeToApplicationTheme,
  syncingThemeState,
  type ThemeSaveInput,
  type ThemeSaveResult,
  type ThemeSyncState,
} from "@/lib/theme-settings";

const THEME_MODE_STORAGE_KEY = "app-theme-preference";
const THEME_SYNC_RETRY_BASE_MS = 1_500;
const THEME_SYNC_RETRY_MAX_MS = 60_000;
const THEME_SYNC_MAX_AUTOMATIC_RETRIES = 6;
const useThemeApplicationEffect =
  Platform.OS === "web" && typeof window !== "undefined"
    ? useLayoutEffect
    : useEffect;

function localThemeRecord(): ApplicationThemeRecord {
  return {
    basedOnPresetId: "default",
    configuration: createThemeConfiguration(),
    createdAt: new Date(0).toISOString(),
    description: "Local fallback theme",
    id: null,
    isActive: true,
    isSystem: false,
    name: "Application theme",
    slug: "application-theme",
    tenantKey: "global",
    updatedAt: new Date(0).toISOString(),
    version: 1,
  };
}

export interface AppThemeContextValue {
  activeTheme: ApplicationThemeRecord;
  activateTheme: (themeId: string) => Promise<{ error: string | null }>;
  branding: ThemeBranding;
  colors: AppColors;
  configuration: ThemeConfiguration;
  isPreviewing: boolean;
  isReady: boolean;
  mode: ThemeMode;
  previewTheme: (configuration: ThemeConfiguration | null) => void;
  resolvedTheme: ResolvedTheme;
  retryThemeSync: () => void;
  saveTheme: (input: ThemeSaveInput) => Promise<ThemeSaveResult>;
  setMode: (mode: ThemeMode) => void;
  shadows: {
    surface: ReturnType<typeof surfaceShadow>;
  };
  syncState: ThemeSyncState;
  tokens: AppThemeTokens;
  toggleTheme: () => void;
}

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

function createNavigationTheme(
  resolvedTheme: ResolvedTheme,
  colors: AppColors,
): NavigationTheme {
  const baseTheme = resolvedTheme === "dark" ? DarkTheme : DefaultTheme;
  return {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.brand,
      background: colors.background,
      card: colors.surface,
      text: colors.foreground,
      border: colors.border,
      notification: colors.danger,
    },
  };
}

function applyWebMetadata(
  branding: ThemeBranding,
  colors: AppColors,
  resolvedTheme: ResolvedTheme,
): void {
  if (Platform.OS !== "web" || typeof document === "undefined") return;

  document.title = branding.websiteName;
  const updateMeta = (name: string, content: string) => {
    let element = document.querySelector<HTMLMetaElement>(
      `meta[name="${name}"]`,
    );
    if (!element) {
      element = document.createElement("meta");
      element.name = name;
      document.head.appendChild(element);
    }
    element.content = content;
  };
  updateMeta("application-name", branding.appName);
  updateMeta("apple-mobile-web-app-title", branding.shortName);
  if (branding.tagline) updateMeta("description", branding.tagline);
  updateMeta("theme-color", colors.navbar);

  let favicon = document.querySelector<HTMLLinkElement>(
    'link[rel~="icon"][data-dynamic-branding="true"]',
  );
  if (branding.faviconUrl) {
    if (!favicon) {
      favicon = document.createElement("link");
      favicon.rel = "icon";
      favicon.dataset.dynamicBranding = "true";
      document.head.appendChild(favicon);
    }
    favicon.href = branding.faviconUrl;
  } else {
    favicon?.remove();
  }

  document.documentElement.style.colorScheme = resolvedTheme;
}

export function AppThemeProvider({ children }: PropsWithChildren) {
  const systemTheme = useColorScheme() ?? "light";
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [activeTheme, setActiveTheme] =
    useState<ApplicationThemeRecord>(localThemeRecord);
  const [previewConfiguration, setPreviewConfiguration] =
    useState<ThemeConfiguration | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [syncState, setSyncState] = useState<ThemeSyncState>(
    initialThemeSyncState,
  );
  const [syncRevision, setSyncRevision] = useState(0);
  const hasCompletedInitialSync = useRef(false);

  const updateSyncState = useCallback((nextState: ThemeSyncState) => {
    setSyncState((currentState) =>
      currentState.status === nextState.status &&
      currentState.message === nextState.message &&
      currentState.retryable === nextState.retryable
        ? currentState
        : nextState,
    );
  }, []);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      AsyncStorage.getItem(THEME_MODE_STORAGE_KEY),
      getCachedApplicationTheme(),
    ])
      .then(([storedModeResult, cachedThemeResult]) => {
        if (!mounted) return;
        const storedMode =
          storedModeResult.status === "fulfilled"
            ? storedModeResult.value
            : null;
        if (
          storedMode === "system" ||
          storedMode === "light" ||
          storedMode === "dark"
        ) {
          setModeState(storedMode);
        } else if (storedMode) {
          AsyncStorage.removeItem(THEME_MODE_STORAGE_KEY).catch(
            () => undefined,
          );
          if (__DEV__) {
            console.warn("[theme] Discarded an invalid display mode.", {
              storedMode,
            });
          }
        }

        if (cachedThemeResult.status === "fulfilled") {
          setActiveTheme(cachedThemeResult.value);
        } else if (__DEV__) {
          console.warn("[theme] Failed to restore the cached theme.", {
            message:
              cachedThemeResult.reason instanceof Error
                ? cachedThemeResult.reason.message
                : String(cachedThemeResult.reason),
          });
        }
      })
      .finally(() => {
        if (mounted) setIsReady(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const resolvedTheme: ResolvedTheme =
    mode === "system" ? systemTheme : mode;
  const configuration =
    previewConfiguration ?? activeTheme.configuration;
  const colors = configuration.colors[resolvedTheme];
  const tokens = configuration.tokens;
  const branding = configuration.branding;

  const retryThemeSync = useCallback(() => {
    setSyncRevision((revision) => revision + 1);
  }, []);

  useEffect(() => {
    if (!isReady) return;

    let cancelled = false;
    let inFlight = false;
    let retryAttempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const clearRetryTimer = () => {
      if (!retryTimer) return;
      clearTimeout(retryTimer);
      retryTimer = null;
    };

    const synchronize = async (showProgress: boolean) => {
      if (cancelled || inFlight) return;
      inFlight = true;
      clearRetryTimer();

      if (showProgress && !hasCompletedInitialSync.current) {
        updateSyncState(syncingThemeState);
      }

      try {
        const result = await fetchApplicationTheme();
        if (cancelled) return;
        hasCompletedInitialSync.current = true;
        setActiveTheme(result.theme);
        updateSyncState(result.syncState);

        if (
          result.syncState.retryable &&
          retryAttempt < THEME_SYNC_MAX_AUTOMATIC_RETRIES
        ) {
          const delay = Math.min(
            THEME_SYNC_RETRY_BASE_MS * 2 ** retryAttempt,
            THEME_SYNC_RETRY_MAX_MS,
          );
          retryAttempt += 1;
          retryTimer = setTimeout(() => {
            void synchronize(false);
          }, delay);
        } else {
          retryAttempt = 0;
        }
      } catch (error: unknown) {
        if (cancelled) return;
        hasCompletedInitialSync.current = true;
        updateSyncState({
          message:
            "Theme synchronization failed unexpectedly. The validated cached theme remains active while the application retries.",
          retryable: true,
          status: "error",
        });
        if (__DEV__) {
          console.warn("[theme-sync] Unexpected synchronization error.", {
            message: error instanceof Error ? error.message : String(error),
          });
        }
        if (retryAttempt < THEME_SYNC_MAX_AUTOMATIC_RETRIES) {
          const delay = Math.min(
            THEME_SYNC_RETRY_BASE_MS * 2 ** retryAttempt,
            THEME_SYNC_RETRY_MAX_MS,
          );
          retryAttempt += 1;
          retryTimer = setTimeout(() => {
            void synchronize(false);
          }, delay);
        }
      } finally {
        inFlight = false;
      }
    };

    const synchronizeNow = () => {
      retryAttempt = 0;
      clearRetryTimer();
      void synchronize(false);
    };

    void synchronize(true);
    const appStateSubscription =
      Platform.OS === "web"
        ? null
        : AppState.addEventListener("change", (nextState) => {
            if (nextState === "active") synchronizeNow();
          });

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("online", synchronizeNow);
    }

    return () => {
      cancelled = true;
      clearRetryTimer();
      appStateSubscription?.remove();
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("online", synchronizeNow);
      }
    };
  }, [isReady, syncRevision, updateSyncState]);

  useEffect(() => {
    const canSubscribe =
      syncState.status === "synced" ||
      syncState.status === "missing" ||
      syncState.status === "invalid";
    if (!isReady || !canSubscribe) return;

    return subscribeToApplicationTheme(
      (theme) => {
        setActiveTheme(theme);
        updateSyncState({
          message: null,
          retryable: false,
          status: "synced",
        });
      },
      (connectionStatus) => {
        if (connectionStatus === "connected") return;
        updateSyncState({
          message:
            "Realtime theme updates disconnected. The active theme remains available while the application reconnects.",
          retryable: true,
          status: "offline",
        });
        retryThemeSync();
      },
    );
  }, [isReady, retryThemeSync, syncState.status, updateSyncState]);

  useThemeApplicationEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const root = document.documentElement;
      root.dataset.theme = activeTheme.slug;
      root.dataset.colorMode = resolvedTheme;
      root.dataset.themePreview = previewConfiguration ? "true" : "false";
      Object.entries(colors).forEach(([name, value]) => {
        root.style.setProperty(
          `--color-${name.replace(
            /[A-Z]/g,
            (letter) => `-${letter.toLowerCase()}`,
          )}`,
          value,
        );
      });
      Object.entries(tokens.spacing).forEach(([name, value]) => {
        root.style.setProperty(`--space-${name}`, `${value}px`);
      });
      Object.entries(tokens.radii).forEach(([name, value]) => {
        root.style.setProperty(`--radius-${name}`, `${value}px`);
      });
      root.style.setProperty(
        "--font-sans",
        tokens.typography.family ?? "system-ui",
      );
      root.style.setProperty(
        "--font-mono",
        tokens.typography.mono ?? "monospace",
      );
      document.body.style.backgroundColor = colors.background;
      document.body.style.color = colors.foreground;
      applyWebMetadata(branding, colors, resolvedTheme);
      return;
    }

    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [
    activeTheme.slug,
    branding,
    colors,
    previewConfiguration,
    resolvedTheme,
    tokens,
  ]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    AsyncStorage.setItem(THEME_MODE_STORAGE_KEY, nextMode).catch(
      (error: unknown) => {
        if (__DEV__) {
          console.warn("[theme] Failed to persist the display mode.", {
            message: error instanceof Error ? error.message : String(error),
          });
        }
      },
    );
  }, []);

  const toggleTheme = useCallback(() => {
    setMode(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setMode]);

  const previewTheme = useCallback(
    (nextConfiguration: ThemeConfiguration | null) => {
      setPreviewConfiguration(
        nextConfiguration
          ? normalizeThemeConfiguration(nextConfiguration)
          : null,
      );
    },
    [],
  );

  const saveTheme = useCallback(
    async (input: ThemeSaveInput): Promise<ThemeSaveResult> => {
      const result = await saveApplicationTheme(input);
      if (result.syncState.status !== "conflict") {
        updateSyncState(result.syncState);
      }
      if (result.theme?.isActive) {
        setActiveTheme(result.theme);
        setPreviewConfiguration(null);
      }
      return result;
    },
    [updateSyncState],
  );

  const activateTheme = useCallback(
    async (themeId: string) => {
      const result = await activateApplicationTheme(themeId);
      if (result.error) return result;
      const synchronized = await fetchApplicationTheme();
      setActiveTheme(synchronized.theme);
      setPreviewConfiguration(null);
      updateSyncState(synchronized.syncState);
      return { error: synchronized.syncState.message };
    },
    [updateSyncState],
  );

  const shadows = useMemo(
    () => ({
      surface: surfaceShadow(resolvedTheme, colors.shadow, tokens.shadows),
    }),
    [colors.shadow, resolvedTheme, tokens.shadows],
  );
  const navigationTheme = useMemo(
    () => createNavigationTheme(resolvedTheme, colors),
    [colors, resolvedTheme],
  );
  const value = useMemo<AppThemeContextValue>(
    () => ({
      activeTheme,
      activateTheme,
      branding,
      colors,
      configuration,
      isPreviewing: previewConfiguration !== null,
      isReady,
      mode,
      previewTheme,
      resolvedTheme,
      retryThemeSync,
      saveTheme,
      setMode,
      shadows,
      syncState,
      tokens,
      toggleTheme,
    }),
    [
      activeTheme,
      activateTheme,
      branding,
      colors,
      configuration,
      isReady,
      mode,
      previewConfiguration,
      previewTheme,
      resolvedTheme,
      retryThemeSync,
      saveTheme,
      setMode,
      shadows,
      syncState,
      tokens,
      toggleTheme,
    ],
  );

  return (
    <AppThemeContext.Provider value={value}>
      <NavigationThemeProvider value={navigationTheme}>
        {children}
      </NavigationThemeProvider>
    </AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppThemeContextValue {
  const context = useContext(AppThemeContext);
  if (!context) {
    throw new Error("useAppTheme must be used within AppThemeProvider");
  }
  return context;
}

export function useOptionalAppTheme(): AppThemeContextValue | null {
  return useContext(AppThemeContext);
}
