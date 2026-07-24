import { Platform, type TextStyle, type ViewStyle } from "react-native";

export type ThemeMode = "system" | "light" | "dark";
export type ResolvedTheme = Exclude<ThemeMode, "system">;

const lightColors = {
  background: "#F7F7F8",
  surface: "#FFFFFF",
  surfaceElevated: "#FFFFFF",
  surfaceMuted: "#F4F4F5",
  card: "#FFFFFF",
  modal: "#FFFFFF",
  table: "#FFFFFF",
  foreground: "#18181B",
  heading: "#09090B",
  foregroundMuted: "#71717A",
  foregroundSubtle: "#A1A1AA",
  disabled: "#E4E4E7",
  disabledForeground: "#A1A1AA",
  border: "#E4E4E7",
  borderStrong: "#D4D4D8",
  divider: "#E4E4E7",
  hover: "#F4F4F5",
  active: "#E4E4E7",
  selected: "#EEF2FF",
  input: "#FFFFFF",
  inputForeground: "#18181B",
  inputPlaceholder: "#A1A1AA",
  inputBorder: "#D4D4D8",
  inputFocus: "#818CF8",
  inputDisabled: "#F4F4F5",
  primary: "#18181B",
  primaryForeground: "#FAFAFA",
  secondary: "#E4E4E7",
  secondaryForeground: "#27272A",
  accent: "#F4F4F5",
  accentForeground: "#27272A",
  brand: "#4F46E5",
  brandSoft: "#EEF2FF",
  success: "#15803D",
  successSoft: "#F0FDF4",
  warning: "#B45309",
  warningSoft: "#FFFBEB",
  danger: "#DC2626",
  dangerSoft: "#FEF2F2",
  info: "#0369A1",
  infoSoft: "#F0F9FF",
  focusRing: "#818CF8",
  overlay: "rgba(9, 9, 11, 0.45)",
  skeleton: "#E4E4E7",
  sidebar: "#FFFFFF",
  sidebarForeground: "#18181B",
  sidebarMuted: "#71717A",
  sidebarActive: "#EEF2FF",
  sidebarActiveForeground: "#4F46E5",
  sidebarBorder: "#E4E4E7",
  navbar: "#FFFFFF",
  navbarForeground: "#18181B",
  navbarBorder: "#E4E4E7",
  buttonPrimary: "#4F46E5",
  buttonPrimaryForeground: "#FFFFFF",
  buttonPrimaryBorder: "#4F46E5",
  buttonPrimaryHover: "#4338CA",
  buttonPrimaryActive: "#3730A3",
  buttonPrimaryDisabled: "#C7D2FE",
  buttonPrimaryDisabledForeground: "#FFFFFF",
  buttonSecondary: "#FFFFFF",
  buttonSecondaryForeground: "#18181B",
  buttonSecondaryBorder: "#D4D4D8",
  buttonSecondaryHover: "#F4F4F5",
  buttonSecondaryActive: "#E4E4E7",
  buttonSecondaryDisabled: "#F4F4F5",
  buttonSecondaryDisabledForeground: "#A1A1AA",
  buttonOutline: "transparent",
  buttonOutlineForeground: "#18181B",
  buttonOutlineBorder: "#D4D4D8",
  buttonOutlineHover: "#F4F4F5",
  buttonOutlineActive: "#E4E4E7",
  buttonGhost: "transparent",
  buttonGhostForeground: "#3F3F46",
  buttonGhostBorder: "transparent",
  buttonGhostHover: "#F4F4F5",
  buttonGhostActive: "#E4E4E7",
  buttonDanger: "#DC2626",
  buttonDangerForeground: "#FFFFFF",
  buttonDangerBorder: "#DC2626",
  buttonDangerHover: "#B91C1C",
  buttonDangerActive: "#991B1B",
  buttonDangerDisabled: "#FECACA",
  buttonDangerDisabledForeground: "#FFFFFF",
  link: "#4F46E5",
  linkHover: "#4338CA",
  onBrand: "#FFFFFF",
  onDanger: "#FFFFFF",
  controlThumb: "#FFFFFF",
  controlBorder: "#A1A1AA",
  controlActive: "#4F46E5",
  controlInactive: "#D4D4D8",
  heroDecoration: "rgba(255, 255, 255, 0.08)",
  heroMuted: "rgba(250, 250, 250, 0.68)",
  heroSubtle: "rgba(250, 250, 250, 0.5)",
  selection: "rgba(79, 70, 229, 0.2)",
  shadow: "#18181B",
} as const;

const darkColors: AppColors = {
  background: "#09090B",
  surface: "#111113",
  surfaceElevated: "#18181B",
  surfaceMuted: "#202023",
  card: "#111113",
  modal: "#18181B",
  table: "#111113",
  foreground: "#FAFAFA",
  heading: "#FFFFFF",
  foregroundMuted: "#A1A1AA",
  foregroundSubtle: "#71717A",
  disabled: "#27272A",
  disabledForeground: "#71717A",
  border: "#27272A",
  borderStrong: "#3F3F46",
  divider: "#27272A",
  hover: "#202023",
  active: "#27272A",
  selected: "#25244A",
  input: "#18181B",
  inputForeground: "#FAFAFA",
  inputPlaceholder: "#71717A",
  inputBorder: "#3F3F46",
  inputFocus: "#A5B4FC",
  inputDisabled: "#202023",
  primary: "#FAFAFA",
  primaryForeground: "#18181B",
  secondary: "#3F3F46",
  secondaryForeground: "#FAFAFA",
  accent: "#27272A",
  accentForeground: "#FAFAFA",
  brand: "#818CF8",
  brandSoft: "#25244A",
  success: "#4ADE80",
  successSoft: "#102A1B",
  warning: "#FBBF24",
  warningSoft: "#2A2110",
  danger: "#F87171",
  dangerSoft: "#321515",
  info: "#38BDF8",
  infoSoft: "#082F49",
  focusRing: "#A5B4FC",
  overlay: "rgba(0, 0, 0, 0.7)",
  skeleton: "#27272A",
  sidebar: "#111113",
  sidebarForeground: "#FAFAFA",
  sidebarMuted: "#A1A1AA",
  sidebarActive: "#25244A",
  sidebarActiveForeground: "#A5B4FC",
  sidebarBorder: "#27272A",
  navbar: "#111113",
  navbarForeground: "#FAFAFA",
  navbarBorder: "#27272A",
  buttonPrimary: "#818CF8",
  buttonPrimaryForeground: "#18181B",
  buttonPrimaryBorder: "#818CF8",
  buttonPrimaryHover: "#A5B4FC",
  buttonPrimaryActive: "#C7D2FE",
  buttonPrimaryDisabled: "#312E81",
  buttonPrimaryDisabledForeground: "#818CF8",
  buttonSecondary: "#18181B",
  buttonSecondaryForeground: "#FAFAFA",
  buttonSecondaryBorder: "#3F3F46",
  buttonSecondaryHover: "#27272A",
  buttonSecondaryActive: "#3F3F46",
  buttonSecondaryDisabled: "#202023",
  buttonSecondaryDisabledForeground: "#71717A",
  buttonOutline: "transparent",
  buttonOutlineForeground: "#FAFAFA",
  buttonOutlineBorder: "#3F3F46",
  buttonOutlineHover: "#202023",
  buttonOutlineActive: "#27272A",
  buttonGhost: "transparent",
  buttonGhostForeground: "#D4D4D8",
  buttonGhostBorder: "transparent",
  buttonGhostHover: "#202023",
  buttonGhostActive: "#27272A",
  buttonDanger: "#F87171",
  buttonDangerForeground: "#18181B",
  buttonDangerBorder: "#F87171",
  buttonDangerHover: "#FCA5A5",
  buttonDangerActive: "#FECACA",
  buttonDangerDisabled: "#450A0A",
  buttonDangerDisabledForeground: "#F87171",
  link: "#A5B4FC",
  linkHover: "#C7D2FE",
  onBrand: "#18181B",
  onDanger: "#18181B",
  controlThumb: "#FFFFFF",
  controlBorder: "#71717A",
  controlActive: "#818CF8",
  controlInactive: "#3F3F46",
  heroDecoration: "rgba(129, 140, 248, 0.16)",
  heroMuted: "rgba(24, 24, 27, 0.65)",
  heroSubtle: "rgba(24, 24, 27, 0.5)",
  selection: "rgba(129, 140, 248, 0.28)",
  shadow: "#000000",
};

export type AppColors = {
  [Key in keyof typeof lightColors]: string;
};

export const colorPalettes: Record<ResolvedTheme, AppColors> = {
  light: lightColors,
  dark: darkColors,
};

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  "2xl": 32,
  "3xl": 40,
  "4xl": 48,
} as const;

export type AppSpacing = {
  [Key in keyof typeof spacing]: number;
};

export const radii = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 18,
  full: 999,
} as const;

export type AppRadii = {
  [Key in keyof typeof radii]: number;
};

export const layout = {
  compactBreakpoint: 380,
  phoneBreakpoint: 600,
  mobileBreakpoint: 768,
  desktopBreakpoint: 1180,
  sidebarExpanded: 272,
  sidebarCollapsed: 80,
  drawerMaxWidth: 304,
  contentMaxWidth: 1440,
  headerHeight: 64,
} as const;

export const typography = {
  family: Platform.select({
    web: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    default: "System",
  }),
  mono: Platform.select({
    web: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    ios: "Menlo",
    default: "monospace",
  }),
} satisfies Record<string, TextStyle["fontFamily"]>;

export interface AppBorderTokens {
  strong: number;
  thin: number;
}

export interface AppShadowTokens {
  elevation: number;
  offsetY: number;
  opacityDark: number;
  opacityLight: number;
  radius: number;
}

export interface AppThemeTokens {
  borders: AppBorderTokens;
  radii: AppRadii;
  shadows: AppShadowTokens;
  spacing: AppSpacing;
  typography: typeof typography;
}

export const defaultThemeTokens: AppThemeTokens = {
  borders: {
    thin: 1,
    strong: 2,
  },
  radii,
  shadows: {
    elevation: 3,
    offsetY: 4,
    opacityDark: 0.25,
    opacityLight: 0.07,
    radius: 14,
  },
  spacing,
  typography,
};

export function surfaceShadow(
  theme: ResolvedTheme,
  color = colorPalettes[theme].shadow,
  tokens = defaultThemeTokens.shadows,
): ViewStyle {
  const opacity =
    theme === "dark" ? tokens.opacityDark : tokens.opacityLight;

  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: color,
      shadowOffset: { width: 0, height: tokens.offsetY },
      shadowOpacity: opacity,
      shadowRadius: tokens.radius,
    },
    android: { elevation: Math.max(1, tokens.elevation - (theme === "dark" ? 1 : 0)) },
    web: {
      boxShadow: `0 ${tokens.offsetY + 6}px ${tokens.radius * 2}px ${color}${Math.round(
        opacity * 255,
      )
        .toString(16)
        .padStart(2, "0")}`,
    },
    default: {},
  })!;
}

// Kept as a small compatibility surface for Expo-style components.
export const Colors = {
  light: {
    text: lightColors.foreground,
    background: lightColors.background,
    tint: lightColors.brand,
    icon: lightColors.foregroundMuted,
    tabIconDefault: lightColors.foregroundSubtle,
    tabIconSelected: lightColors.brand,
  },
  dark: {
    text: darkColors.foreground,
    background: darkColors.background,
    tint: darkColors.brand,
    icon: darkColors.foregroundMuted,
    tabIconDefault: darkColors.foregroundSubtle,
    tabIconSelected: darkColors.brand,
  },
};

export const Fonts = {
  sans: typography.family,
  serif: Platform.select({ web: "Georgia, serif", default: "serif" }),
  rounded: typography.family,
  mono: typography.mono,
};
