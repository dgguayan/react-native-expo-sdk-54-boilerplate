import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  GLOBAL_THEME_TENANT_KEY,
  type ApplicationThemeRecord,
  createThemeConfiguration,
  normalizeThemeConfiguration,
  type ThemeConfiguration,
} from "@/constants/theme-config";
import { supabase } from "@/lib/supabase";

const APPLICATION_THEME_CACHE_KEY = "application-theme-v2";
const THEME_SYNC_REQUEST_TIMEOUT_MS = 10_000;

interface ApplicationThemeRow {
  configuration: unknown;
  created_at: string;
  description: string | null;
  id: string;
  is_active: boolean;
  is_system: boolean;
  name: string;
  slug: string;
  tenant_key: string;
  updated_at: string;
  version: number;
}

interface ErrorLike {
  code?: string;
  details?: string | null;
  hint?: string | null;
  message?: string;
}

export type ThemeSyncStatus =
  | "idle"
  | "syncing"
  | "synced"
  | "missing"
  | "invalid"
  | "conflict"
  | "unconfigured"
  | "forbidden"
  | "offline"
  | "error";

export interface ThemeSyncState {
  message: string | null;
  retryable: boolean;
  status: ThemeSyncStatus;
}

export interface ThemeSettingResult {
  syncState: ThemeSyncState;
  theme: ApplicationThemeRecord;
}

export interface ThemeSaveInput {
  activate?: boolean;
  configuration: ThemeConfiguration;
  description?: string | null;
  expectedVersion?: number | null;
  id?: string | null;
  name: string;
  tenantKey?: string;
}

export interface ThemeSaveResult {
  error: string | null;
  syncState: ThemeSyncState;
  theme: ApplicationThemeRecord | null;
}

export const initialThemeSyncState: ThemeSyncState = {
  message: null,
  retryable: false,
  status: "idle",
};

export const syncingThemeState: ThemeSyncState = {
  message: null,
  retryable: false,
  status: "syncing",
};

let inFlightThemeFetch: Promise<ThemeSettingResult> | null = null;

function developmentLog(
  message: string,
  details?: Record<string, unknown>,
): void {
  if (!__DEV__) return;
  console.info(`[theme-sync] ${message}`, details ?? {});
}

function createFallbackTheme(): ApplicationThemeRecord {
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
    tenantKey: GLOBAL_THEME_TENANT_KEY,
    updatedAt: new Date(0).toISOString(),
    version: 1,
  };
}

function mapThemeRow(value: unknown): ApplicationThemeRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Partial<ApplicationThemeRow>;
  if (
    typeof row.id !== "string" ||
    typeof row.name !== "string" ||
    typeof row.slug !== "string" ||
    typeof row.tenant_key !== "string" ||
    typeof row.version !== "number"
  ) {
    return null;
  }

  const configuration = normalizeThemeConfiguration(row.configuration);
  return {
    basedOnPresetId: configuration.basedOnPresetId,
    configuration,
    createdAt:
      typeof row.created_at === "string"
        ? row.created_at
        : new Date(0).toISOString(),
    description:
      typeof row.description === "string" ? row.description : null,
    id: row.id,
    isActive: row.is_active === true,
    isSystem: row.is_system === true,
    name: row.name.trim() || "Application theme",
    slug: row.slug,
    tenantKey: row.tenant_key,
    updatedAt:
      typeof row.updated_at === "string"
        ? row.updated_at
        : new Date(0).toISOString(),
    version: Math.max(1, Math.floor(row.version)),
  };
}

function classifySyncError(error: ErrorLike): ThemeSyncState {
  const code = error.code?.toUpperCase() ?? "";
  const rawMessage = error.message ?? "Unknown theme synchronization error.";
  const normalizedMessage = rawMessage.toLowerCase();

  if (code === "40001") {
    return {
      message:
        "This theme changed after the editor was opened. Reload the latest version before saving.",
      retryable: false,
      status: "conflict",
    };
  }

  if (code === "PGRST205" || code === "42P01") {
    return {
      message:
        "Dynamic theme storage is not provisioned. Apply migration 202607250005_create_dynamic_themes.sql, then retry.",
      retryable: false,
      status: "unconfigured",
    };
  }

  if (
    code === "42501" ||
    code === "PGRST301" ||
    normalizedMessage.includes("permission denied") ||
    normalizedMessage.includes("row-level security")
  ) {
    return {
      message:
        "Supabase denied theme access. Verify the dynamic theme RLS policies and the current user's theme permission.",
      retryable: false,
      status: "forbidden",
    };
  }

  if (
    normalizedMessage.includes("failed to fetch") ||
    normalizedMessage.includes("load failed") ||
    normalizedMessage.includes("network") ||
    normalizedMessage.includes("offline") ||
    normalizedMessage.includes("timeout") ||
    normalizedMessage.includes("abort")
  ) {
    return {
      message:
        "Theme synchronization is offline. The validated cached theme remains active while the application reconnects.",
      retryable: true,
      status: "offline",
    };
  }

  return {
    message:
      "Theme synchronization failed. The validated cached theme remains active and synchronization will retry.",
    retryable: true,
    status: "error",
  };
}

function logSyncFailure(
  operation: "activate" | "delete" | "fetch" | "list" | "save",
  error: ErrorLike,
): void {
  developmentLog(`Supabase ${operation} failed.`, {
    code: error.code ?? "unknown",
    details: error.details ?? null,
    hint: error.hint ?? null,
    message: error.message ?? "Unknown error",
    schema: "public",
    table: "application_themes",
    tenantKey: GLOBAL_THEME_TENANT_KEY,
  });
}

export async function getCachedApplicationTheme(): Promise<ApplicationThemeRecord> {
  try {
    const cached = await AsyncStorage.getItem(APPLICATION_THEME_CACHE_KEY);
    if (!cached) return createFallbackTheme();
    const parsed = JSON.parse(cached) as unknown;
    const mapped = mapThemeRow(
      parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        "configuration" in parsed
        ? {
            ...(parsed as Record<string, unknown>),
            created_at: (parsed as Record<string, unknown>).createdAt,
            is_active: (parsed as Record<string, unknown>).isActive,
            is_system: (parsed as Record<string, unknown>).isSystem,
            tenant_key: (parsed as Record<string, unknown>).tenantKey,
            updated_at: (parsed as Record<string, unknown>).updatedAt,
          }
        : parsed,
    );
    if (mapped) return mapped;

    developmentLog("Discarded an invalid cached theme document.");
    await AsyncStorage.removeItem(APPLICATION_THEME_CACHE_KEY).catch(
      () => undefined,
    );
  } catch (error) {
    developmentLog("Unable to restore the cached theme document.", {
      message: error instanceof Error ? error.message : String(error),
    });
    await AsyncStorage.removeItem(APPLICATION_THEME_CACHE_KEY).catch(
      () => undefined,
    );
  }

  return createFallbackTheme();
}

export async function cacheApplicationTheme(
  theme: ApplicationThemeRecord,
): Promise<void> {
  const validated = {
    ...theme,
    configuration: normalizeThemeConfiguration(theme.configuration),
  };
  await AsyncStorage.setItem(
    APPLICATION_THEME_CACHE_KEY,
    JSON.stringify(validated),
  );
}

async function performThemeFetch(): Promise<ThemeSettingResult> {
  const fallbackTheme = await getCachedApplicationTheme();
  const abortController = new AbortController();
  const timeout = setTimeout(
    () => abortController.abort(),
    THEME_SYNC_REQUEST_TIMEOUT_MS,
  );
  let response;

  try {
    response = await supabase
      .schema("public")
      .from("application_themes")
      .select(
        "id,tenant_key,name,slug,description,configuration,version,is_active,is_system,created_at,updated_at",
      )
      .eq("tenant_key", GLOBAL_THEME_TENANT_KEY)
      .eq("is_active", true)
      .abortSignal(abortController.signal)
      .maybeSingle();
  } catch (caughtError: unknown) {
    const error: ErrorLike = {
      message:
        caughtError instanceof Error
          ? caughtError.message
          : String(caughtError),
    };
    logSyncFailure("fetch", error);
    return { syncState: classifySyncError(error), theme: fallbackTheme };
  } finally {
    clearTimeout(timeout);
  }

  const { data, error } = response;
  if (error) {
    logSyncFailure("fetch", error);
    return { syncState: classifySyncError(error), theme: fallbackTheme };
  }

  if (!data) {
    return {
      syncState: {
        message:
          "No active shared theme exists. The validated default theme is active until an administrator saves one.",
        retryable: false,
        status: "missing",
      },
      theme: fallbackTheme,
    };
  }

  const theme = mapThemeRow(data);
  if (!theme) {
    developmentLog("The active database theme was invalid.", { data });
    return {
      syncState: {
        message:
          "The active shared theme is invalid. The validated cached theme remains active until an administrator repairs it.",
        retryable: false,
        status: "invalid",
      },
      theme: fallbackTheme,
    };
  }

  await cacheApplicationTheme(theme).catch((cacheError: unknown) => {
    developmentLog("The synchronized theme could not be cached.", {
      message:
        cacheError instanceof Error
          ? cacheError.message
          : String(cacheError),
    });
  });

  return {
    syncState: { message: null, retryable: false, status: "synced" },
    theme,
  };
}

export function fetchApplicationTheme(): Promise<ThemeSettingResult> {
  if (inFlightThemeFetch) return inFlightThemeFetch;
  inFlightThemeFetch = performThemeFetch().finally(() => {
    inFlightThemeFetch = null;
  });
  return inFlightThemeFetch;
}

export async function listApplicationThemes(): Promise<{
  error: string | null;
  themes: ApplicationThemeRecord[];
}> {
  const { data, error } = await supabase
    .schema("public")
    .from("application_themes")
    .select(
      "id,tenant_key,name,slug,description,configuration,version,is_active,is_system,created_at,updated_at",
    )
    .eq("tenant_key", GLOBAL_THEME_TENANT_KEY)
    .order("updated_at", { ascending: false });

  if (error) {
    logSyncFailure("list", error);
    return { error: classifySyncError(error).message, themes: [] };
  }

  return {
    error: null,
    themes: (data ?? [])
      .map(mapThemeRow)
      .filter((theme): theme is ApplicationThemeRecord => theme !== null),
  };
}

export async function saveApplicationTheme(
  input: ThemeSaveInput,
): Promise<ThemeSaveResult> {
  const configuration = normalizeThemeConfiguration(input.configuration);
  const { data: savedThemeId, error: rpcError } = await supabase.rpc(
    "save_application_theme",
    {
      activate_theme: input.activate ?? true,
      expected_version: input.expectedVersion ?? null,
      target_tenant_key: input.tenantKey ?? GLOBAL_THEME_TENANT_KEY,
      target_theme_id: input.id ?? undefined,
      theme_configuration: configuration,
      theme_description: input.description ?? undefined,
      theme_name: input.name.trim(),
    },
  );

  if (rpcError) {
    logSyncFailure("save", rpcError);
    const syncState = classifySyncError(rpcError);
    return { error: syncState.message, syncState, theme: null };
  }

  const { data, error } = await supabase
    .schema("public")
    .from("application_themes")
    .select(
      "id,tenant_key,name,slug,description,configuration,version,is_active,is_system,created_at,updated_at",
    )
    .eq("id", savedThemeId as string)
    .single();

  if (error) {
    logSyncFailure("fetch", error);
    const syncState = classifySyncError(error);
    return { error: syncState.message, syncState, theme: null };
  }

  const theme = mapThemeRow(data);
  if (!theme) {
    const syncState: ThemeSyncState = {
      message: "Supabase returned an invalid theme after saving.",
      retryable: true,
      status: "invalid",
    };
    return { error: syncState.message, syncState, theme: null };
  }

  if (theme.isActive) {
    await cacheApplicationTheme(theme).catch(() => undefined);
  }
  return {
    error: null,
    syncState: { message: null, retryable: false, status: "synced" },
    theme,
  };
}

export async function activateApplicationTheme(
  themeId: string,
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("activate_application_theme", {
    target_tenant_key: GLOBAL_THEME_TENANT_KEY,
    target_theme_id: themeId,
  });
  if (!error) return { error: null };
  logSyncFailure("activate", error);
  return { error: classifySyncError(error).message };
}

export async function deleteApplicationTheme(
  themeId: string,
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("delete_application_theme", {
    target_theme_id: themeId,
  });
  if (!error) return { error: null };
  logSyncFailure("delete", error);
  return { error: classifySyncError(error).message };
}

type ThemeRealtimeStatus = "connected" | "disconnected";

export function subscribeToApplicationTheme(
  onThemeChange: (theme: ApplicationThemeRecord) => void,
  onConnectionChange?: (status: ThemeRealtimeStatus) => void,
): () => void {
  let closed = false;
  const channel = supabase
    .channel("active-application-theme")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "application_themes",
        filter: `tenant_key=eq.${GLOBAL_THEME_TENANT_KEY}`,
      },
      (payload) => {
        const theme = mapThemeRow(payload.new);
        if (!theme?.isActive) return;
        cacheApplicationTheme(theme).catch((cacheError: unknown) => {
          developmentLog("A realtime theme could not be cached.", {
            message:
              cacheError instanceof Error
                ? cacheError.message
                : String(cacheError),
          });
        });
        onThemeChange(theme);
      },
    )
    .subscribe((status, error) => {
      if (closed) return;
      if (status === "SUBSCRIBED") {
        onConnectionChange?.("connected");
        return;
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        developmentLog("Realtime theme subscription disconnected.", {
          message: error?.message ?? status,
          status,
        });
        onConnectionChange?.("disconnected");
      }
    });

  return () => {
    closed = true;
    supabase.removeChannel(channel).catch(() => undefined);
  };
}
