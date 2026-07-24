import {
  type AppColors,
  type AppThemeTokens,
  type ResolvedTheme,
} from "@/constants/theme";
import {
  DEFAULT_THEME_PRESET_ID,
  isThemePresetId,
  themePresets,
  type ThemePresetId,
} from "@/constants/theme-presets";
import {
  getContrastRatio,
  isValidThemeColor,
} from "@/lib/color-utils";

export const THEME_SCHEMA_VERSION = 2;
export const GLOBAL_THEME_TENANT_KEY = "global";

export interface ThemeBranding {
  appName: string;
  faviconUrl: string | null;
  logoDarkUrl: string | null;
  logoLightUrl: string | null;
  logoUrl: string | null;
  shortName: string;
  tagline: string;
  websiteName: string;
}

export interface ThemeConfiguration {
  basedOnPresetId: ThemePresetId;
  branding: ThemeBranding;
  colors: Record<ResolvedTheme, AppColors>;
  schemaVersion: typeof THEME_SCHEMA_VERSION;
  tokens: AppThemeTokens;
}

export interface ApplicationThemeRecord {
  basedOnPresetId: ThemePresetId;
  configuration: ThemeConfiguration;
  createdAt: string;
  description: string | null;
  id: string | null;
  isActive: boolean;
  isSystem: boolean;
  name: string;
  slug: string;
  tenantKey: string;
  updatedAt: string;
  version: number;
}

export interface ThemeContrastIssue {
  backgroundToken: keyof AppColors;
  foregroundToken: keyof AppColors;
  label: string;
  minimum: number;
  mode: ResolvedTheme;
  ratio: number;
}

export interface ThemeColorGroup {
  description: string;
  label: string;
  tokens: readonly (keyof AppColors)[];
}

export const defaultBranding: ThemeBranding = {
  appName: "Workspace",
  faviconUrl: null,
  logoDarkUrl: null,
  logoLightUrl: null,
  logoUrl: null,
  shortName: "Workspace",
  tagline: "Command center",
  websiteName: "Workspace",
};

export const themeColorGroups: readonly ThemeColorGroup[] = [
  {
    label: "Brand & status",
    description: "Core identity and semantic feedback colors.",
    tokens: [
      "brand",
      "brandSoft",
      "primary",
      "primaryForeground",
      "secondary",
      "secondaryForeground",
      "accent",
      "accentForeground",
      "success",
      "successSoft",
      "warning",
      "warningSoft",
      "danger",
      "dangerSoft",
      "info",
      "infoSoft",
    ],
  },
  {
    label: "Surfaces",
    description: "Application, card, modal, table, and layered backgrounds.",
    tokens: [
      "background",
      "surface",
      "surfaceElevated",
      "surfaceMuted",
      "card",
      "modal",
      "table",
      "overlay",
      "skeleton",
      "shadow",
    ],
  },
  {
    label: "Text & borders",
    description: "Typography hierarchy, links, dividers, and outlines.",
    tokens: [
      "foreground",
      "heading",
      "foregroundMuted",
      "foregroundSubtle",
      "disabledForeground",
      "link",
      "linkHover",
      "border",
      "borderStrong",
      "divider",
    ],
  },
  {
    label: "Interaction",
    description: "Shared hover, active, selected, disabled, and focus states.",
    tokens: [
      "hover",
      "active",
      "selected",
      "disabled",
      "focusRing",
      "selection",
      "controlThumb",
      "controlBorder",
      "controlActive",
      "controlInactive",
    ],
  },
  {
    label: "Navigation",
    description: "Sidebar and header surfaces, labels, borders, and selection.",
    tokens: [
      "sidebar",
      "sidebarForeground",
      "sidebarMuted",
      "sidebarActive",
      "sidebarActiveForeground",
      "sidebarBorder",
      "navbar",
      "navbarForeground",
      "navbarBorder",
    ],
  },
  {
    label: "Forms",
    description: "Input surfaces, text, placeholder, validation, and focus.",
    tokens: [
      "input",
      "inputForeground",
      "inputPlaceholder",
      "inputBorder",
      "inputFocus",
      "inputDisabled",
    ],
  },
  {
    label: "Primary button",
    description: "Default, hover, active, border, and disabled states.",
    tokens: [
      "buttonPrimary",
      "buttonPrimaryForeground",
      "buttonPrimaryBorder",
      "buttonPrimaryHover",
      "buttonPrimaryActive",
      "buttonPrimaryDisabled",
      "buttonPrimaryDisabledForeground",
    ],
  },
  {
    label: "Secondary & outline buttons",
    description: "Secondary and outlined action variants.",
    tokens: [
      "buttonSecondary",
      "buttonSecondaryForeground",
      "buttonSecondaryBorder",
      "buttonSecondaryHover",
      "buttonSecondaryActive",
      "buttonSecondaryDisabled",
      "buttonSecondaryDisabledForeground",
      "buttonOutline",
      "buttonOutlineForeground",
      "buttonOutlineBorder",
      "buttonOutlineHover",
      "buttonOutlineActive",
    ],
  },
  {
    label: "Ghost & destructive buttons",
    description: "Low-emphasis and destructive action variants.",
    tokens: [
      "buttonGhost",
      "buttonGhostForeground",
      "buttonGhostBorder",
      "buttonGhostHover",
      "buttonGhostActive",
      "buttonDanger",
      "buttonDangerForeground",
      "buttonDangerBorder",
      "buttonDangerHover",
      "buttonDangerActive",
      "buttonDangerDisabled",
      "buttonDangerDisabledForeground",
    ],
  },
  {
    label: "Special content",
    description: "Readable foregrounds and decorative authentication surfaces.",
    tokens: [
      "onBrand",
      "onDanger",
      "heroDecoration",
      "heroMuted",
      "heroSubtle",
    ],
  },
] as const;

const contrastPairs: readonly {
  background: keyof AppColors;
  foreground: keyof AppColors;
  label: string;
  minimum: number;
}[] = [
  {
    background: "background",
    foreground: "foreground",
    label: "Primary text on application background",
    minimum: 4.5,
  },
  {
    background: "surface",
    foreground: "heading",
    label: "Headings on cards",
    minimum: 4.5,
  },
  {
    background: "surface",
    foreground: "foregroundMuted",
    label: "Secondary text on cards",
    minimum: 4.5,
  },
  {
    background: "buttonPrimary",
    foreground: "buttonPrimaryForeground",
    label: "Primary button label",
    minimum: 4.5,
  },
  {
    background: "buttonSecondary",
    foreground: "buttonSecondaryForeground",
    label: "Secondary button label",
    minimum: 4.5,
  },
  {
    background: "buttonDanger",
    foreground: "buttonDangerForeground",
    label: "Destructive button label",
    minimum: 4.5,
  },
  {
    background: "sidebar",
    foreground: "sidebarForeground",
    label: "Sidebar label",
    minimum: 4.5,
  },
  {
    background: "sidebarActive",
    foreground: "sidebarActiveForeground",
    label: "Active sidebar label",
    minimum: 4.5,
  },
  {
    background: "navbar",
    foreground: "navbarForeground",
    label: "Header label",
    minimum: 4.5,
  },
  {
    background: "input",
    foreground: "inputForeground",
    label: "Input text",
    minimum: 4.5,
  },
  {
    background: "input",
    foreground: "inputPlaceholder",
    label: "Input placeholder",
    minimum: 3,
  },
  {
    background: "background",
    foreground: "focusRing",
    label: "Focus indicator",
    minimum: 3,
  },
] as const;

function cloneThemeTokens(tokens: AppThemeTokens): AppThemeTokens {
  return {
    borders: { ...tokens.borders },
    radii: { ...tokens.radii },
    shadows: { ...tokens.shadows },
    spacing: { ...tokens.spacing },
    typography: { ...tokens.typography },
  };
}

export function cloneThemeConfiguration(
  configuration: ThemeConfiguration,
): ThemeConfiguration {
  return {
    ...configuration,
    branding: { ...configuration.branding },
    colors: {
      dark: { ...configuration.colors.dark },
      light: { ...configuration.colors.light },
    },
    tokens: cloneThemeTokens(configuration.tokens),
  };
}

export function createThemeConfiguration(
  presetId: ThemePresetId = DEFAULT_THEME_PRESET_ID,
): ThemeConfiguration {
  const preset = themePresets[presetId];
  return {
    basedOnPresetId: presetId,
    branding: { ...defaultBranding },
    colors: {
      dark: { ...preset.colors.dark },
      light: { ...preset.colors.light },
    },
    schemaVersion: THEME_SCHEMA_VERSION,
    tokens: cloneThemeTokens(preset.tokens),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function boundedString(
  value: unknown,
  fallback: string,
  maximum: number,
): string {
  if (typeof value !== "string") return fallback;
  const normalized = value.trim();
  return normalized ? normalized.slice(0, maximum) : fallback;
}

function optionalString(
  value: unknown,
  fallback: string,
  maximum: number,
): string {
  return typeof value === "string"
    ? value.trim().slice(0, maximum)
    : fallback;
}

function assetUrl(value: unknown, fallback: string | null): string | null {
  if (value === null) return null;
  if (typeof value !== "string") return fallback;
  const normalized = value.trim();
  if (!normalized) return null;
  if (/^https?:\/\//i.test(normalized) && normalized.length <= 4096) {
    return normalized;
  }
  return fallback;
}

function boundedNumber(
  value: unknown,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(maximum, Math.max(minimum, value))
    : fallback;
}

function normalizeColors(
  value: unknown,
  fallback: AppColors,
): AppColors {
  const source = isRecord(value) ? value : {};
  return Object.fromEntries(
    (Object.keys(fallback) as (keyof AppColors)[]).map((key) => [
      key,
      isValidThemeColor(source[key]) ? source[key] : fallback[key],
    ]),
  ) as AppColors;
}

export function normalizeThemeConfiguration(
  value: unknown,
): ThemeConfiguration {
  const source = isRecord(value) ? value : {};
  const basedOnPresetId = isThemePresetId(source.basedOnPresetId)
    ? source.basedOnPresetId
    : isThemePresetId(source.preset)
      ? source.preset
      : DEFAULT_THEME_PRESET_ID;
  const fallback = createThemeConfiguration(basedOnPresetId);
  const branding = isRecord(source.branding) ? source.branding : {};
  const colors = isRecord(source.colors) ? source.colors : {};
  const tokens = isRecord(source.tokens) ? source.tokens : {};
  const borders = isRecord(tokens.borders) ? tokens.borders : {};
  const radii = isRecord(tokens.radii) ? tokens.radii : {};
  const shadows = isRecord(tokens.shadows) ? tokens.shadows : {};
  const spacing = isRecord(tokens.spacing) ? tokens.spacing : {};
  const typography = isRecord(tokens.typography) ? tokens.typography : {};
  const appName = boundedString(
    branding.appName,
    fallback.branding.appName,
    80,
  );
  const websiteName = boundedString(branding.websiteName, appName, 80);
  const shortName = boundedString(
    branding.shortName,
    appName.slice(0, 32),
    32,
  );

  return {
    basedOnPresetId,
    branding: {
      appName,
      websiteName,
      shortName,
      tagline: optionalString(
        branding.tagline,
        fallback.branding.tagline,
        140,
      ),
      logoUrl: assetUrl(branding.logoUrl, fallback.branding.logoUrl),
      logoLightUrl: assetUrl(
        branding.logoLightUrl,
        fallback.branding.logoLightUrl,
      ),
      logoDarkUrl: assetUrl(
        branding.logoDarkUrl,
        fallback.branding.logoDarkUrl,
      ),
      faviconUrl: assetUrl(
        branding.faviconUrl,
        fallback.branding.faviconUrl,
      ),
    },
    colors: {
      light: normalizeColors(colors.light, fallback.colors.light),
      dark: normalizeColors(colors.dark, fallback.colors.dark),
    },
    schemaVersion: THEME_SCHEMA_VERSION,
    tokens: {
      borders: {
        thin: boundedNumber(
          borders.thin,
          fallback.tokens.borders.thin,
          0,
          4,
        ),
        strong: boundedNumber(
          borders.strong,
          fallback.tokens.borders.strong,
          0,
          6,
        ),
      },
      radii: {
        sm: boundedNumber(radii.sm, fallback.tokens.radii.sm, 0, 32),
        md: boundedNumber(radii.md, fallback.tokens.radii.md, 0, 40),
        lg: boundedNumber(radii.lg, fallback.tokens.radii.lg, 0, 48),
        xl: boundedNumber(radii.xl, fallback.tokens.radii.xl, 0, 64),
        full: boundedNumber(
          radii.full,
          fallback.tokens.radii.full,
          100,
          9999,
        ),
      },
      shadows: {
        elevation: boundedNumber(
          shadows.elevation,
          fallback.tokens.shadows.elevation,
          0,
          24,
        ),
        offsetY: boundedNumber(
          shadows.offsetY,
          fallback.tokens.shadows.offsetY,
          0,
          32,
        ),
        opacityDark: boundedNumber(
          shadows.opacityDark,
          fallback.tokens.shadows.opacityDark,
          0,
          1,
        ),
        opacityLight: boundedNumber(
          shadows.opacityLight,
          fallback.tokens.shadows.opacityLight,
          0,
          1,
        ),
        radius: boundedNumber(
          shadows.radius,
          fallback.tokens.shadows.radius,
          0,
          48,
        ),
      },
      spacing: {
        xxs: boundedNumber(spacing.xxs, fallback.tokens.spacing.xxs, 0, 16),
        xs: boundedNumber(spacing.xs, fallback.tokens.spacing.xs, 2, 24),
        sm: boundedNumber(spacing.sm, fallback.tokens.spacing.sm, 4, 32),
        md: boundedNumber(spacing.md, fallback.tokens.spacing.md, 6, 40),
        lg: boundedNumber(spacing.lg, fallback.tokens.spacing.lg, 8, 48),
        xl: boundedNumber(spacing.xl, fallback.tokens.spacing.xl, 12, 64),
        "2xl": boundedNumber(
          spacing["2xl"],
          fallback.tokens.spacing["2xl"],
          16,
          80,
        ),
        "3xl": boundedNumber(
          spacing["3xl"],
          fallback.tokens.spacing["3xl"],
          20,
          96,
        ),
        "4xl": boundedNumber(
          spacing["4xl"],
          fallback.tokens.spacing["4xl"],
          24,
          112,
        ),
      },
      typography: {
        family: boundedString(
          typography.family,
          fallback.tokens.typography.family ?? "System",
          180,
        ),
        mono: boundedString(
          typography.mono,
          fallback.tokens.typography.mono ?? "monospace",
          180,
        ),
      },
    },
  };
}

export function getThemeContrastIssues(
  configuration: ThemeConfiguration,
): ThemeContrastIssue[] {
  return (["light", "dark"] as const).flatMap((mode) =>
    contrastPairs.flatMap((pair) => {
      const ratio = getContrastRatio(
        configuration.colors[mode][pair.foreground],
        configuration.colors[mode][pair.background],
      );
      return ratio !== null && ratio < pair.minimum
        ? [
            {
              backgroundToken: pair.background,
              foregroundToken: pair.foreground,
              label: pair.label,
              minimum: pair.minimum,
              mode,
              ratio,
            },
          ]
        : [];
    }),
  );
}

export function getThemeLogoUrl(
  branding: ThemeBranding,
  mode: ResolvedTheme,
): string | null {
  return mode === "dark"
    ? (branding.logoDarkUrl ?? branding.logoUrl)
    : (branding.logoLightUrl ?? branding.logoUrl);
}

export function formatThemeTokenLabel(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (character) => character.toUpperCase());
}
