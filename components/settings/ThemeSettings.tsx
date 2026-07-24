import { Ionicons } from "@expo/vector-icons";
import {
  type ComponentProps,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type DimensionValue,
} from "react-native";

import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { AdministrationModal } from "@/components/administration/AdministrationModal";
import { BrandingAssetField } from "@/components/settings/BrandingAssetField";
import { ColorTokenField } from "@/components/settings/ColorTokenField";
import { ThemeNumberField } from "@/components/settings/ThemeNumberField";
import { ThemePreview } from "@/components/settings/ThemePreview";
import { Badge } from "@/components/ui/Badge";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { PERMISSIONS } from "@/constants/authorization";
import {
  type ApplicationThemeRecord,
  cloneThemeConfiguration,
  createThemeConfiguration,
  defaultBranding,
  getThemeContrastIssues,
  themeColorGroups,
  type ThemeConfiguration,
} from "@/constants/theme-config";
import type {
  AppRadii,
  AppSpacing,
  ResolvedTheme,
  ThemeMode,
} from "@/constants/theme";
import {
  themePresetList,
  themePresets,
  type ThemePresetId,
} from "@/constants/theme-presets";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import {
  deleteApplicationTheme,
  listApplicationThemes,
} from "@/lib/theme-settings";
import {
  exportThemeConfiguration,
  importThemeConfiguration,
} from "@/lib/theme-transfer";
import { useAuth } from "@/providers/AuthProvider";
import { useAppTheme } from "@/providers/ThemeProvider";

type EditorSection =
  | "overview"
  | "branding"
  | "colors"
  | "foundations"
  | "accessibility";

interface PendingAction {
  description: string;
  run: () => void | Promise<void>;
  title: string;
}

const modeOptions = [
  { label: "System", value: "system" },
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
] as const;

const colorModeOptions = [
  { label: "Light tokens", value: "light" },
  { label: "Dark tokens", value: "dark" },
] as const;

const sectionOptions: readonly {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: EditorSection;
}[] = [
  { icon: "albums-outline", label: "Overview", value: "overview" },
  { icon: "business-outline", label: "Branding", value: "branding" },
  { icon: "color-palette-outline", label: "Colors", value: "colors" },
  { icon: "options-outline", label: "Foundations", value: "foundations" },
  {
    icon: "accessibility-outline",
    label: "Accessibility",
    value: "accessibility",
  },
] as const;

const spacingBounds: Record<
  keyof AppSpacing,
  { maximum: number; minimum: number }
> = {
  xxs: { maximum: 16, minimum: 0 },
  xs: { maximum: 24, minimum: 2 },
  sm: { maximum: 32, minimum: 4 },
  md: { maximum: 40, minimum: 6 },
  lg: { maximum: 48, minimum: 8 },
  xl: { maximum: 64, minimum: 12 },
  "2xl": { maximum: 80, minimum: 16 },
  "3xl": { maximum: 96, minimum: 20 },
  "4xl": { maximum: 112, minimum: 24 },
};

function serializeEditor(
  name: string,
  description: string,
  configuration: ThemeConfiguration,
): string {
  return JSON.stringify({ configuration, description, name });
}

function ThemeSectionHeader({
  action,
  description,
  title,
}: {
  action?: React.ReactNode;
  description: string;
  title: string;
}) {
  const { colors, tokens } = useAppTheme();
  const responsive = useResponsiveLayout();
  return (
    <View
      style={{
        flexDirection: responsive.isPhone ? "column" : "row",
        alignItems: responsive.isPhone ? "stretch" : "center",
        justifyContent: "space-between",
        gap: tokens.spacing.sm,
      }}
    >
      <View style={{ minWidth: 0, flex: 1 }}>
        <Text
          style={{
            color: colors.heading,
            fontSize: 15,
            fontWeight: "700",
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            marginTop: 3,
            color: colors.foregroundMuted,
            fontSize: 12,
            lineHeight: 17,
          }}
        >
          {description}
        </Text>
      </View>
      {action}
    </View>
  );
}

function ThemePanel({ children }: React.PropsWithChildren) {
  const { colors, tokens } = useAppTheme();
  const responsive = useResponsiveLayout();
  return (
    <View
      style={{
        gap: tokens.spacing.md,
        borderWidth: tokens.borders.thin,
        borderColor: colors.border,
        borderRadius: tokens.radii.lg,
        backgroundColor: colors.surfaceMuted,
        padding: responsive.isCompact ? tokens.spacing.sm : tokens.spacing.md,
      }}
    >
      {children}
    </View>
  );
}

function EditorNavigation({
  onChange,
  value,
}: {
  onChange: (value: EditorSection) => void;
  value: EditorSection;
}) {
  const { colors, tokens } = useAppTheme();
  return (
    <View
      accessibilityLabel="Theme editor sections"
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: tokens.spacing.xs,
      }}
    >
      {sectionOptions.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => ({
              minHeight: 42,
              flexDirection: "row",
              flexWrap: "nowrap",
              alignItems: "center",
              justifyContent: "center",
              gap: tokens.spacing.xs,
              borderWidth: tokens.borders.thin,
              borderColor: selected ? colors.brand : colors.border,
              borderRadius: tokens.radii.full,
              backgroundColor: selected
                ? colors.brandSoft
                : pressed
                  ? colors.buttonGhostActive
                  : colors.surface,
              paddingHorizontal: tokens.spacing.md,
            })}
          >
            <Ionicons
              color={selected ? colors.brand : colors.foregroundMuted}
              name={option.icon}
              size={16}
            />
            <Text
              numberOfLines={1}
              style={{
                color: selected ? colors.brand : colors.foreground,
                fontSize: 12,
                fontWeight: selected ? "700" : "600",
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ThemeLibraryCard({
  disabled,
  onActivate,
  onDelete,
  onEdit,
  record,
  selected,
  width,
}: {
  disabled: boolean;
  onActivate: () => void;
  onDelete: () => void;
  onEdit: () => void;
  record: ApplicationThemeRecord;
  selected: boolean;
  width: DimensionValue;
}) {
  const { colors, tokens } = useAppTheme();
  return (
    <View
      style={{
        width,
        minWidth: 0,
        gap: tokens.spacing.sm,
        borderWidth: selected
          ? tokens.borders.strong
          : tokens.borders.thin,
        borderColor: selected ? colors.brand : colors.border,
        borderRadius: tokens.radii.md,
        backgroundColor: selected ? colors.brandSoft : colors.surface,
        padding: tokens.spacing.sm,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: tokens.spacing.xs,
        }}
      >
        <View style={{ minWidth: 0, flex: 1 }}>
          <Text
            numberOfLines={1}
            style={{
              color: colors.foreground,
              fontSize: 13,
              fontWeight: "700",
            }}
          >
            {record.name}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              marginTop: 2,
              color: colors.foregroundMuted,
              fontSize: 10,
            }}
          >
            Version {record.version} · {record.slug}
          </Text>
        </View>
        {record.isActive ? <Badge label="Active" tone="success" /> : null}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing.xs,
        }}
      >
        <Button
          disabled={disabled}
          icon="create-outline"
          onPress={onEdit}
          style={{ minHeight: 38, flex: 1, paddingHorizontal: tokens.spacing.sm }}
          title="Edit"
          variant="secondary"
        />
        {!record.isActive ? (
          <Button
            disabled={disabled}
            icon="checkmark-circle-outline"
            onPress={onActivate}
            style={{ minHeight: 38, flex: 1, paddingHorizontal: tokens.spacing.sm }}
            title="Activate"
            variant="outline"
          />
        ) : null}
        {!record.isActive && !record.isSystem ? (
          <Pressable
            accessibilityLabel={`Delete ${record.name}`}
            accessibilityRole="button"
            disabled={disabled}
            onPress={onDelete}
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
            <Ionicons color={colors.danger} name="trash-outline" size={16} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function ThemeSettings() {
  const {
    authorizationError,
    authorizationLoading,
    can,
    refreshAuthorization,
  } = useAuth();
  const {
    activeTheme,
    activateTheme,
    colors,
    mode,
    previewTheme,
    retryThemeSync,
    saveTheme,
    setMode,
    syncState,
    tokens,
  } = useAppTheme();
  const responsive = useResponsiveLayout();
  const canManage = can(PERMISSIONS.editTheme) && !authorizationLoading;
  const [section, setSection] = useState<EditorSection>("overview");
  const [colorMode, setColorMode] = useState<ResolvedTheme>("light");
  const [expandedColorGroup, setExpandedColorGroup] = useState(0);
  const [editorId, setEditorId] = useState<string | null>(activeTheme.id);
  const [editorVersion, setEditorVersion] = useState<number | null>(
    activeTheme.version,
  );
  const [name, setName] = useState(activeTheme.name);
  const [description, setDescription] = useState(
    activeTheme.description ?? "",
  );
  const [draft, setDraft] = useState(() =>
    cloneThemeConfiguration(activeTheme.configuration),
  );
  const [baseline, setBaseline] = useState(() =>
    serializeEditor(
      activeTheme.name,
      activeTheme.description ?? "",
      activeTheme.configuration,
    ),
  );
  const [themes, setThemes] = useState<ApplicationThemeRecord[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] =
    useState<PendingAction | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<ApplicationThemeRecord | null>(null);
  const activeRevisionRef = useRef(
    `${activeTheme.id ?? "local"}:${activeTheme.version}`,
  );

  const serializedDraft = useMemo(
    () => serializeEditor(name, description, draft),
    [description, draft, name],
  );
  const dirty = serializedDraft !== baseline;
  const previewing =
    canManage && (dirty || editorId !== activeTheme.id);
  const contrastIssues = useMemo(
    () => getThemeContrastIssues(draft),
    [draft],
  );
  const currentPreset = themePresets[draft.basedOnPresetId];
  const fieldWidth: DimensionValue = responsive.isPhone ? "100%" : "48.5%";
  const libraryWidth: DimensionValue = responsive.isPhone ? "100%" : "48.5%";

  const resetEditor = useCallback((record: ApplicationThemeRecord) => {
    const configuration = cloneThemeConfiguration(record.configuration);
    setEditorId(record.id);
    setEditorVersion(record.version);
    setName(record.name);
    setDescription(record.description ?? "");
    setDraft(configuration);
    setBaseline(
      serializeEditor(record.name, record.description ?? "", configuration),
    );
    setMessage(null);
    setError(null);
  }, []);

  useEffect(() => {
    const revision = `${activeTheme.id ?? "local"}:${activeTheme.version}`;
    if (activeRevisionRef.current === revision) return;
    activeRevisionRef.current = revision;

    if (dirty && !saving) {
      setMessage(
        "A newer active theme was published while you were editing. Your draft remains in preview; reload the active theme before saving over it.",
      );
      return;
    }
    resetEditor(activeTheme);
  }, [activeTheme, dirty, resetEditor, saving]);

  useEffect(() => {
    previewTheme(previewing ? draft : null);
    return () => previewTheme(null);
  }, [draft, previewTheme, previewing]);

  const refreshLibrary = useCallback(async () => {
    if (!canManage) {
      setThemes([activeTheme]);
      return;
    }
    setLibraryLoading(true);
    setLibraryError(null);
    const result = await listApplicationThemes();
    setLibraryLoading(false);
    setThemes(result.themes);
    setLibraryError(result.error);
  }, [activeTheme, canManage]);

  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  const requestAction = (
    action: PendingAction,
    requireCleanDraft = true,
  ) => {
    if (requireCleanDraft && dirty) {
      setPendingAction(action);
      return;
    }
    void action.run();
  };

  const updateBranding = (
    key: keyof ThemeConfiguration["branding"],
    value: string | null,
  ) => {
    setDraft((current) => ({
      ...current,
      branding: { ...current.branding, [key]: value },
    }));
    setMessage(null);
  };

  const applyPreset = (presetId: ThemePresetId) => {
    const run = () => {
      const presetConfiguration = createThemeConfiguration(presetId);
      setDraft({
        ...presetConfiguration,
        branding: { ...draft.branding },
      });
      setMessage(null);
      setError(null);
    };
    requestAction({
      title: `Start from ${themePresets[presetId].label}?`,
      description:
        "This replaces the unsaved design tokens while preserving the current branding fields.",
      run,
    });
  };

  const handleImport = async () => {
    const result = await importThemeConfiguration();
    if (result.error) {
      setError(result.error);
      return;
    }
    if (!result.configuration) return;
    requestAction({
      title: "Import this theme?",
      description:
        "The imported configuration replaces every unsaved branding and design token value.",
      run: () => {
        setDraft(cloneThemeConfiguration(result.configuration!));
        setName(`${name} import`);
        setMessage("Theme imported into the live preview. Save to publish it.");
      },
    });
  };

  const handleSave = async () => {
    if (!canManage || saving) return;
    if (name.trim().length < 2) {
      setError("Theme name must contain at least two characters.");
      return;
    }
    if (
      draft.branding.appName.trim().length < 2 ||
      draft.branding.websiteName.trim().length < 2
    ) {
      setError(
        "Application name and website name must each contain at least two characters.",
      );
      setSection("branding");
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    const result = await saveTheme({
      activate: true,
      configuration: draft,
      description,
      expectedVersion: editorVersion,
      id: editorId,
      name,
    });
    setSaving(false);
    if (result.error || !result.theme) {
      setError(result.error ?? "The theme could not be saved.");
      return;
    }
    resetEditor(result.theme);
    setMessage("Theme saved, versioned, and activated across the application.");
    await refreshLibrary();
  };

  const handleClone = () => {
    setEditorId(null);
    setEditorVersion(null);
    setName(`${name} copy`);
    setDescription(description);
    setDraft(cloneThemeConfiguration(draft));
    setBaseline("");
    setMessage("A new theme copy is ready. Save to create and activate it.");
    setError(null);
  };

  const handleNew = () => {
    requestAction({
      title: "Create a new theme?",
      description:
        "The current unsaved draft will be replaced by a clean Default-based theme.",
      run: () => {
        setEditorId(null);
        setEditorVersion(null);
        setName("Custom theme");
        setDescription("A custom white-label application theme.");
        setDraft(createThemeConfiguration());
        setBaseline("");
        setSection("branding");
        setMessage("New theme draft created.");
      },
    });
  };

  const handleActivate = (record: ApplicationThemeRecord) => {
    if (!record.id) return;
    requestAction({
      title: `Activate ${record.name}?`,
      description:
        "The selected theme will immediately become visible to every user.",
      run: async () => {
        setError(null);
        const result = await activateTheme(record.id!);
        if (result.error) {
          setError(result.error);
          return;
        }
        setMessage(`${record.name} is now active.`);
        await refreshLibrary();
      },
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    const result = await deleteApplicationTheme(deleteTarget.id);
    setDeleteTarget(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    setMessage("Theme deleted. Version history was removed with it.");
    await refreshLibrary();
  };

  const updateColor = (token: keyof ThemeConfiguration["colors"]["light"], value: string) => {
    setDraft((current) => ({
      ...current,
      colors: {
        ...current.colors,
        [colorMode]: {
          ...current.colors[colorMode],
          [token]: value,
        },
      },
    }));
  };

  const renderOverview = () => (
    <View style={{ gap: tokens.spacing.lg }}>
      <ThemePanel>
        <ThemeSectionHeader
          title="Theme library"
          description="Create unlimited themes, edit any version, and choose the active system appearance."
          action={
            canManage ? (
              <Button
                icon="add-outline"
                onPress={handleNew}
                title="New theme"
                variant="secondary"
              />
            ) : undefined
          }
        />
        {libraryLoading ? (
          <ActivityIndicator color={colors.brand} />
        ) : (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: tokens.spacing.sm,
            }}
          >
            {(themes.length ? themes : [activeTheme]).map((record) => (
              <ThemeLibraryCard
                key={record.id ?? "local"}
                disabled={!canManage || saving}
                onActivate={() => handleActivate(record)}
                onDelete={() => setDeleteTarget(record)}
                onEdit={() =>
                  requestAction({
                    title: `Edit ${record.name}?`,
                    description:
                      "The selected theme will replace the current editor draft and open in live preview.",
                    run: () => resetEditor(record),
                  })
                }
                record={record}
                selected={editorId === record.id}
                width={libraryWidth}
              />
            ))}
          </View>
        )}
      </ThemePanel>

      <ThemePanel>
        <ThemeSectionHeader
          title="Preset starting points"
          description="Presets are templates only. Every value remains editable after applying one."
          action={
            canManage ? (
              <Button
                icon="refresh-outline"
                onPress={() =>
                  requestAction({
                    title: "Restore the complete Default theme?",
                    description:
                      "Branding, light and dark colors, typography, spacing, shape, and elevation will return to their original values.",
                    run: () => {
                      setDraft(createThemeConfiguration());
                      setMessage("Default theme restored in preview. Save to publish it.");
                    },
                  })
                }
                title="Restore default"
                variant="ghost"
              />
            ) : undefined
          }
        />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing.sm,
          }}
        >
          {themePresetList.map((preset) => {
            const selected = preset.id === draft.basedOnPresetId;
            return (
              <Pressable
                key={preset.id}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: !canManage }}
                disabled={!canManage}
                onPress={() => applyPreset(preset.id)}
                style={({ pressed }) => ({
                  width: fieldWidth,
                  minWidth: 0,
                  gap: tokens.spacing.sm,
                  borderWidth: selected
                    ? tokens.borders.strong
                    : tokens.borders.thin,
                  borderColor: selected ? colors.brand : colors.border,
                  borderRadius: tokens.radii.md,
                  backgroundColor: selected
                    ? colors.brandSoft
                    : colors.surface,
                  padding: tokens.spacing.sm,
                  opacity: pressed ? 0.75 : !canManage ? 0.6 : 1,
                })}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: tokens.spacing.xs,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    {preset.preview.map((previewColor, index) => (
                      <View
                        key={previewColor}
                        style={{
                          width: 24,
                          height: 24,
                          marginLeft: index ? -5 : 0,
                          borderWidth: 2,
                          borderColor: colors.surface,
                          borderRadius: tokens.radii.full,
                          backgroundColor: previewColor,
                        }}
                      />
                    ))}
                  </View>
                  {selected ? <Badge label="Base" tone="brand" /> : null}
                </View>
                <View>
                  <Text
                    style={{
                      color: colors.foreground,
                      fontSize: 13,
                      fontWeight: "700",
                    }}
                  >
                    {preset.label}
                  </Text>
                  <Text
                    style={{
                      marginTop: 3,
                      color: colors.foregroundMuted,
                      fontSize: 11,
                      lineHeight: 16,
                    }}
                  >
                    {preset.description}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ThemePanel>

      <ThemePanel>
        <ThemeSectionHeader
          title="Personal display mode"
          description="This device preference follows the OS or forces a light/dark appearance. It does not modify the shared theme."
        />
        <SegmentedControl<ThemeMode>
          accessibilityLabel="Display mode"
          onChange={setMode}
          options={modeOptions}
          value={mode}
        />
      </ThemePanel>

      <ThemePreview />
    </View>
  );

  const renderBranding = () => (
    <View style={{ gap: tokens.spacing.lg }}>
      <ThemePanel>
        <ThemeSectionHeader
          title="Application identity"
          description="These names update the login experience, shell, browser title, and reusable branding surfaces."
          action={
            canManage ? (
              <Button
                icon="arrow-undo-outline"
                onPress={() =>
                  setDraft((current) => ({
                    ...current,
                    branding: { ...defaultBranding },
                  }))
                }
                title="Reset branding"
                variant="ghost"
              />
            ) : undefined
          }
        />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing.sm,
          }}
        >
          <View style={{ width: fieldWidth, minWidth: 0 }}>
            <Input
              editable={canManage}
              label="Application name"
              onChangeText={(value) => updateBranding("appName", value)}
              value={draft.branding.appName}
            />
          </View>
          <View style={{ width: fieldWidth, minWidth: 0 }}>
            <Input
              editable={canManage}
              label="Website name"
              onChangeText={(value) => updateBranding("websiteName", value)}
              value={draft.branding.websiteName}
            />
          </View>
          <View style={{ width: fieldWidth, minWidth: 0 }}>
            <Input
              editable={canManage}
              label="Short name"
              onChangeText={(value) => updateBranding("shortName", value)}
              value={draft.branding.shortName}
            />
          </View>
          <View style={{ width: fieldWidth, minWidth: 0 }}>
            <Input
              editable={canManage}
              label="Tagline"
              onChangeText={(value) => updateBranding("tagline", value)}
              value={draft.branding.tagline}
            />
          </View>
        </View>
      </ThemePanel>

      <ThemePanel>
        <ThemeSectionHeader
          title="Logos & favicon"
          description="SVG stays vector-perfect. PNG, JPG, and WebP assets are resized and compressed before secure upload."
        />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing.sm,
          }}
        >
          <View style={{ width: fieldWidth, minWidth: 0 }}>
            <BrandingAssetField
              description="General logo fallback for every mode."
              disabled={!canManage}
              kind="logo"
              label="Default logo"
              onChange={(url) => updateBranding("logoUrl", url)}
              value={draft.branding.logoUrl}
            />
          </View>
          <View style={{ width: fieldWidth, minWidth: 0 }}>
            <BrandingAssetField
              description="Optional logo optimized for light surfaces."
              disabled={!canManage}
              kind="logo-light"
              label="Light logo"
              onChange={(url) => updateBranding("logoLightUrl", url)}
              value={draft.branding.logoLightUrl}
            />
          </View>
          <View style={{ width: fieldWidth, minWidth: 0 }}>
            <BrandingAssetField
              description="Optional logo optimized for dark surfaces."
              disabled={!canManage}
              kind="logo-dark"
              label="Dark logo"
              onChange={(url) => updateBranding("logoDarkUrl", url)}
              value={draft.branding.logoDarkUrl}
            />
          </View>
          <View style={{ width: fieldWidth, minWidth: 0 }}>
            <BrandingAssetField
              description="Browser and web-app icon, up to 5 MB."
              disabled={!canManage}
              kind="favicon"
              label="Favicon"
              onChange={(url) => updateBranding("faviconUrl", url)}
              value={draft.branding.faviconUrl}
            />
          </View>
        </View>
      </ThemePanel>

      <ThemePreview />
    </View>
  );

  const renderColors = () => {
    const presetDefaults = currentPreset.colors[colorMode];
    return (
      <View style={{ gap: tokens.spacing.lg }}>
        <ThemePanel>
          <ThemeSectionHeader
            title="Color system"
            description="Edit semantic tokens in HEX, RGB, or HSL. Every component consumes these values automatically."
            action={
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing.xs,
                }}
              >
                {contrastIssues.length ? (
                  <Badge
                    label={`${contrastIssues.length} contrast warning${
                      contrastIssues.length === 1 ? "" : "s"
                    }`}
                    tone="warning"
                  />
                ) : (
                  <Badge label="WCAG checks pass" tone="success" />
                )}
                {canManage ? (
                  <Button
                    icon="arrow-undo-outline"
                    onPress={() =>
                      setDraft((current) => ({
                        ...current,
                        colors: {
                          ...current.colors,
                          [colorMode]: {
                            ...themePresets[current.basedOnPresetId].colors[
                              colorMode
                            ],
                          },
                        },
                      }))
                    }
                    title={`Reset ${colorMode}`}
                    variant="ghost"
                  />
                ) : null}
              </View>
            }
          />
          <SegmentedControl<ResolvedTheme>
            accessibilityLabel="Color token mode"
            onChange={setColorMode}
            options={colorModeOptions}
            value={colorMode}
          />
        </ThemePanel>

        {themeColorGroups.map((group, groupIndex) => {
          const expanded = expandedColorGroup === groupIndex;
          return (
            <View
              key={group.label}
              style={{
                overflow: "hidden",
                borderWidth: tokens.borders.thin,
                borderColor: colors.border,
                borderRadius: tokens.radii.lg,
                backgroundColor: colors.surfaceMuted,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() =>
                  setExpandedColorGroup(expanded ? -1 : groupIndex)
                }
                style={({ pressed }) => ({
                  minHeight: 62,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing.sm,
                  padding: tokens.spacing.md,
                  backgroundColor: pressed ? colors.hover : "transparent",
                })}
              >
                <View style={{ minWidth: 0, flex: 1 }}>
                  <Text
                    style={{
                      color: colors.foreground,
                      fontSize: 14,
                      fontWeight: "700",
                    }}
                  >
                    {group.label}
                  </Text>
                  <Text
                    style={{
                      marginTop: 2,
                      color: colors.foregroundMuted,
                      fontSize: 11,
                    }}
                  >
                    {group.description} · {group.tokens.length} tokens
                  </Text>
                </View>
                <Ionicons
                  color={colors.foregroundMuted}
                  name={expanded ? "chevron-up" : "chevron-down"}
                  size={18}
                />
              </Pressable>
              {expanded ? (
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: tokens.spacing.sm,
                    borderTopWidth: tokens.borders.thin,
                    borderTopColor: colors.border,
                    padding: tokens.spacing.md,
                  }}
                >
                  {canManage ? (
                    <View style={{ width: "100%", alignItems: "flex-end" }}>
                      <Button
                        icon="arrow-undo-outline"
                        onPress={() =>
                          setDraft((current) => {
                            const defaults =
                              themePresets[current.basedOnPresetId].colors[
                                colorMode
                              ];
                            return {
                              ...current,
                              colors: {
                                ...current.colors,
                                [colorMode]: {
                                  ...current.colors[colorMode],
                                  ...Object.fromEntries(
                                    group.tokens.map((token) => [
                                      token,
                                      defaults[token],
                                    ]),
                                  ),
                                },
                              },
                            };
                          })
                        }
                        title="Reset section"
                        variant="ghost"
                      />
                    </View>
                  ) : null}
                  {group.tokens.map((token) => (
                    <View key={token} style={{ width: fieldWidth, minWidth: 0 }}>
                      <ColorTokenField
                        defaultValue={presetDefaults[token]}
                        disabled={!canManage}
                        label={token}
                        onChange={(value) => updateColor(token, value)}
                        value={draft.colors[colorMode][token]}
                      />
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
        <ThemePreview />
      </View>
    );
  };

  const renderFoundations = () => (
    <View style={{ gap: tokens.spacing.lg }}>
      <ThemePanel>
        <ThemeSectionHeader
          title="Typography"
          description="Use installed native font family names or a CSS font stack on web. Custom font-file loading is reserved for a future asset type."
          action={
            canManage ? (
              <Button
                icon="arrow-undo-outline"
                onPress={() =>
                  setDraft((current) => ({
                    ...current,
                    tokens: {
                      ...themePresets[current.basedOnPresetId].tokens,
                      borders: {
                        ...themePresets[current.basedOnPresetId].tokens.borders,
                      },
                      radii: {
                        ...themePresets[current.basedOnPresetId].tokens.radii,
                      },
                      shadows: {
                        ...themePresets[current.basedOnPresetId].tokens.shadows,
                      },
                      spacing: {
                        ...themePresets[current.basedOnPresetId].tokens.spacing,
                      },
                      typography: {
                        ...themePresets[current.basedOnPresetId].tokens
                          .typography,
                      },
                    },
                  }))
                }
                title="Reset foundations"
                variant="ghost"
              />
            ) : undefined
          }
        />
        <View style={{ gap: tokens.spacing.sm }}>
          <Input
            editable={canManage}
            label="Sans-serif family"
            onChangeText={(value) =>
              setDraft((current) => ({
                ...current,
                tokens: {
                  ...current.tokens,
                  typography: {
                    ...current.tokens.typography,
                    family: value,
                  },
                },
              }))
            }
            value={draft.tokens.typography.family}
          />
          <Input
            editable={canManage}
            label="Monospace family"
            onChangeText={(value) =>
              setDraft((current) => ({
                ...current,
                tokens: {
                  ...current.tokens,
                  typography: {
                    ...current.tokens.typography,
                    mono: value,
                  },
                },
              }))
            }
            value={draft.tokens.typography.mono}
          />
        </View>
      </ThemePanel>

      <ThemePanel>
        <ThemeSectionHeader
          title="Corner radii"
          description="Reusable shape tokens automatically update cards, inputs, buttons, menus, and overlays."
        />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing.sm,
          }}
        >
          {(Object.keys(draft.tokens.radii) as (keyof AppRadii)[]).map(
            (key) => (
              <ThemeNumberField
                key={key}
                disabled={!canManage}
                label={`Radius ${key}`}
                maximum={key === "full" ? 9999 : 64}
                minimum={key === "full" ? 100 : 0}
                onChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    tokens: {
                      ...current.tokens,
                      radii: { ...current.tokens.radii, [key]: value },
                    },
                  }))
                }
                value={draft.tokens.radii[key]}
              />
            ),
          )}
        </View>
      </ThemePanel>

      <ThemePanel>
        <ThemeSectionHeader
          title="Spacing scale"
          description="Central spacing tokens preserve consistent rhythm across mobile, tablet, and desktop layouts."
        />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing.sm,
          }}
        >
          {(Object.keys(draft.tokens.spacing) as (keyof AppSpacing)[]).map(
            (key) => (
              <ThemeNumberField
                key={key}
                disabled={!canManage}
                label={`Space ${key}`}
                maximum={spacingBounds[key].maximum}
                minimum={spacingBounds[key].minimum}
                onChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    tokens: {
                      ...current.tokens,
                      spacing: { ...current.tokens.spacing, [key]: value },
                    },
                  }))
                }
                value={draft.tokens.spacing[key]}
              />
            ),
          )}
        </View>
      </ThemePanel>

      <ThemePanel>
        <ThemeSectionHeader
          title="Borders & elevation"
          description="Tune outline weight and cross-platform surface depth without editing components."
        />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing.sm,
          }}
        >
          <ThemeNumberField
            disabled={!canManage}
            label="Thin border"
            maximum={4}
            minimum={0}
            onChange={(value) =>
              setDraft((current) => ({
                ...current,
                tokens: {
                  ...current.tokens,
                  borders: { ...current.tokens.borders, thin: value },
                },
              }))
            }
            value={draft.tokens.borders.thin}
          />
          <ThemeNumberField
            disabled={!canManage}
            label="Strong border"
            maximum={6}
            minimum={0}
            onChange={(value) =>
              setDraft((current) => ({
                ...current,
                tokens: {
                  ...current.tokens,
                  borders: { ...current.tokens.borders, strong: value },
                },
              }))
            }
            value={draft.tokens.borders.strong}
          />
          {(
            [
              ["elevation", 0, 24, 1],
              ["offsetY", 0, 32, 1],
              ["radius", 0, 48, 1],
              ["opacityLight", 0, 1, 0.01],
              ["opacityDark", 0, 1, 0.01],
            ] as const
          ).map(([key, minimum, maximum, step]) => (
            <ThemeNumberField
              key={key}
              disabled={!canManage}
              label={`Shadow ${key}`}
              maximum={maximum}
              minimum={minimum}
              onChange={(value) =>
                setDraft((current) => ({
                  ...current,
                  tokens: {
                    ...current.tokens,
                    shadows: { ...current.tokens.shadows, [key]: value },
                  },
                }))
              }
              step={step}
              value={draft.tokens.shadows[key]}
            />
          ))}
        </View>
      </ThemePanel>
      <ThemePreview />
    </View>
  );

  const renderAccessibility = () => (
    <View style={{ gap: tokens.spacing.lg }}>
      <ThemePanel>
        <ThemeSectionHeader
          title="WCAG contrast audit"
          description="The live audit checks essential text, navigation, input, button, and focus combinations in both modes."
          action={
            contrastIssues.length ? (
              <Badge label="Review needed" tone="warning" />
            ) : (
              <Badge label="Checks pass" tone="success" />
            )
          }
        />
        {contrastIssues.length ? (
          <View style={{ gap: tokens.spacing.xs }}>
            {contrastIssues.map((issue) => (
              <View
                key={`${issue.mode}-${issue.label}`}
                style={{
                  minHeight: 48,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing.sm,
                  borderWidth: tokens.borders.thin,
                  borderColor: colors.warning,
                  borderRadius: tokens.radii.sm,
                  backgroundColor: colors.warningSoft,
                  padding: tokens.spacing.sm,
                }}
              >
                <Ionicons
                  color={colors.warning}
                  name="warning-outline"
                  size={18}
                />
                <View style={{ minWidth: 0, flex: 1 }}>
                  <Text
                    style={{
                      color: colors.foreground,
                      fontSize: 12,
                      fontWeight: "700",
                    }}
                  >
                    {issue.label} · {issue.mode}
                  </Text>
                  <Text
                    style={{
                      marginTop: 2,
                      color: colors.foregroundMuted,
                      fontSize: 10,
                    }}
                  >
                    {issue.foregroundToken} on {issue.backgroundToken}:{" "}
                    {issue.ratio.toFixed(2)}:1 (minimum {issue.minimum}:1)
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View
            style={{
              minHeight: 80,
              alignItems: "center",
              justifyContent: "center",
              gap: tokens.spacing.xs,
              borderRadius: tokens.radii.md,
              backgroundColor: colors.successSoft,
              padding: tokens.spacing.md,
            }}
          >
            <Ionicons
              color={colors.success}
              name="checkmark-circle-outline"
              size={26}
            />
            <Text
              style={{
                color: colors.success,
                fontSize: 13,
                fontWeight: "700",
                textAlign: "center",
              }}
            >
              Essential contrast combinations meet their WCAG thresholds.
            </Text>
          </View>
        )}
      </ThemePanel>
      <ThemePanel>
        <ThemeSectionHeader
          title="Accessibility guardrails"
          description="Warnings do not block deliberate brand choices, but visible focus and readable text should be resolved before publishing."
        />
        {[
          "Focus indicators are tokenized and preserved in light and dark modes.",
          "Touch controls keep at least a 44-point target in shared components.",
          "Theme controls expose labels, roles, selected state, and validation feedback.",
          "Uploaded SVG files are rejected when executable content is detected.",
        ].map((item) => (
          <View
            key={item}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing.sm,
            }}
          >
            <Ionicons
              color={colors.success}
              name="checkmark-circle"
              size={16}
            />
            <Text
              style={{
                minWidth: 0,
                flex: 1,
                color: colors.foregroundMuted,
                fontSize: 12,
                lineHeight: 17,
              }}
            >
              {item}
            </Text>
          </View>
        ))}
      </ThemePanel>
      <ThemePreview />
    </View>
  );

  const currentSection =
    section === "overview"
      ? renderOverview()
      : section === "branding"
        ? renderBranding()
        : section === "colors"
          ? renderColors()
          : section === "foundations"
            ? renderFoundations()
            : renderAccessibility();
  const statusError =
    error ?? authorizationError ?? libraryError ?? syncState.message;

  return (
    <View style={{ gap: responsive.isMobile ? tokens.spacing.lg : tokens.spacing.xl }}>
      <View
        style={{
          gap: tokens.spacing.md,
          borderWidth: tokens.borders.thin,
          borderColor: previewing ? colors.brand : colors.border,
          borderRadius: tokens.radii.lg,
          backgroundColor: colors.surface,
          padding: responsive.isCompact ? tokens.spacing.sm : tokens.spacing.md,
        }}
      >
        <View
          style={{
            flexDirection: responsive.isPhone ? "column" : "row",
            alignItems: responsive.isPhone ? "stretch" : "center",
            gap: tokens.spacing.sm,
          }}
        >
          <View style={{ minWidth: 0, flex: 1 }}>
            <Input
              editable={canManage}
              label="Theme name"
              onChangeText={setName}
              value={name}
            />
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing.xs,
            }}
          >
            <Badge
              label={canManage ? "Theme editor" : "Read only"}
              tone={canManage ? "brand" : "neutral"}
            />
            {dirty ? <Badge label="Unsaved" tone="warning" /> : null}
            {previewing ? <Badge label="Previewing" tone="info" /> : null}
          </View>
        </View>
        <Input
          editable={canManage}
          label="Description"
          multiline
          numberOfLines={2}
          onChangeText={setDescription}
          value={description}
        />

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing.sm,
          }}
        >
          <View style={{ minWidth: 0, flex: 1 }}>
            {statusError ? (
              <Text
                accessibilityLiveRegion="polite"
                style={{
                  color:
                    error || authorizationError ? colors.danger : colors.warning,
                  fontSize: 11,
                  lineHeight: 16,
                }}
              >
                {statusError}
              </Text>
            ) : message ? (
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: colors.success, fontSize: 11, lineHeight: 16 }}
              >
                {message}
              </Text>
            ) : !canManage ? (
              <Text
                style={{
                  color: colors.foregroundMuted,
                  fontSize: 11,
                  lineHeight: 16,
                }}
              >
                The theme.edit permission is required to publish changes.
              </Text>
            ) : (
              <Text
                style={{
                  color: colors.foregroundMuted,
                  fontSize: 11,
                  lineHeight: 16,
                }}
              >
                Based on {currentPreset.label}. Live preview never writes until Save.
              </Text>
            )}
          </View>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "flex-end",
              gap: tokens.spacing.xs,
            }}
          >
            {authorizationError ? (
              <Button
                icon="shield-checkmark-outline"
                loading={authorizationLoading}
                onPress={() => void refreshAuthorization()}
                title="Retry access"
                variant="secondary"
              />
            ) : null}
            {syncState.retryable || syncState.status === "unconfigured" ? (
              <Button
                icon="refresh-outline"
                onPress={retryThemeSync}
                title="Retry sync"
                variant="secondary"
              />
            ) : null}
            <Button
              disabled={!canManage}
              icon="download-outline"
              onPress={() => void handleImport()}
              title="Import"
              variant="ghost"
            />
            <Button
              icon="share-outline"
              onPress={async () => {
                const result = await exportThemeConfiguration(draft, name);
                if (result.error) setError(result.error);
              }}
              title="Export"
              variant="ghost"
            />
            <Button
              disabled={!canManage}
              icon="copy-outline"
              onPress={handleClone}
              title="Duplicate"
              variant="secondary"
            />
            {(dirty || editorId !== activeTheme.id) && canManage ? (
              <Button
                icon="close-outline"
                onPress={() =>
                  requestAction(
                    {
                      title: "Discard this draft?",
                      description:
                        "All unsaved theme and branding changes will be removed.",
                      run: () => resetEditor(activeTheme),
                    },
                    dirty,
                  )
                }
                title="Cancel"
                variant="outline"
              />
            ) : null}
            <Button
              disabled={!canManage || saving || (!dirty && editorId === activeTheme.id)}
              icon="save-outline"
              loading={saving}
              onPress={() => void handleSave()}
              title={editorId ? "Save & activate" : "Create & activate"}
            />
          </View>
        </View>
      </View>

      <EditorNavigation onChange={setSection} value={section} />
      {currentSection}

      <AdministrationModal
        description={pendingAction?.description}
        footer={
          <>
            <Button
              fullWidth={responsive.isCompact}
              onPress={() => setPendingAction(null)}
              title="Keep editing"
              variant="secondary"
            />
            <Button
              fullWidth={responsive.isCompact}
              onPress={async () => {
                const action = pendingAction;
                setPendingAction(null);
                await action?.run();
              }}
              title="Continue"
              variant="danger"
            />
          </>
        }
        onClose={() => setPendingAction(null)}
        title={pendingAction?.title ?? "Confirm change"}
        visible={pendingAction !== null}
        width={520}
      >
        <Text
          style={{
            color: colors.foregroundMuted,
            fontSize: 13,
            lineHeight: 19,
          }}
        >
          This action cannot restore values that have not been saved.
        </Text>
      </AdministrationModal>

      <AdministrationModal
        description={
          deleteTarget
            ? `${deleteTarget.name} and all of its version history will be removed.`
            : undefined
        }
        footer={
          <>
            <Button
              fullWidth={responsive.isCompact}
              onPress={() => setDeleteTarget(null)}
              title="Cancel"
              variant="secondary"
            />
            <Button
              fullWidth={responsive.isCompact}
              icon="trash-outline"
              onPress={() => void handleDelete()}
              title="Delete theme"
              variant="danger"
            />
          </>
        }
        onClose={() => setDeleteTarget(null)}
        title="Delete this theme?"
        visible={deleteTarget !== null}
        width={520}
      >
        <Text
          style={{
            color: colors.foregroundMuted,
            fontSize: 13,
            lineHeight: 19,
          }}
        >
          Active and system themes are protected. This deletion is only allowed
          for inactive custom themes.
        </Text>
      </AdministrationModal>
    </View>
  );
}
