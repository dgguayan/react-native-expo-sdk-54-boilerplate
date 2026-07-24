# Dynamic theme and branding architecture

The application uses one data-driven theme engine for React Native, React
Native Web, React Navigation, and browser metadata. Presets are starting
templates; published themes are complete, editable documents stored in
Supabase.

## Runtime flow

```text
public.application_themes (active tenant row)
                    |
                    v
validated AsyncStorage cache --> AppThemeProvider --> resolved light/dark mode
                                            |        |        |        |
                                            v        v        v        v
                                      RN components  Nav   CSS vars  metadata
```

`AppThemeProvider` restores the validated cached document and personal display
mode while the native splash screen is still visible. Corrupt or unknown data
is normalized against a built-in preset before it reaches a component. The
provider then reconciles with Supabase, subscribes to active-theme changes, and
uses capped exponential retry for transient failures.

The provider exposes:

- the active versioned theme record;
- the resolved semantic color and foundation tokens;
- white-label branding;
- a non-persistent live-preview layer;
- `system`, `light`, and `dark` personal display modes;
- secure save and activate operations.

Live preview is an overlay only. It updates every mounted screen immediately,
but it is never cached or sent to another user until Save & Activate succeeds.

## Data model

Migration
`supabase/migrations/202607250005_create_dynamic_themes.sql` creates:

- `application_themes`: tenant-scoped named themes with complete JSON
  configuration, version, active/system flags, and audit fields;
- `application_theme_versions`: immutable snapshots for backup, history, and
  future restore workflows;
- an `application-branding` Storage bucket restricted to SVG, PNG, JPEG, and
  WebP with a 5 MB server-side limit;
- atomic `save_application_theme`, `activate_application_theme`, and
  `delete_application_theme` RPCs;
- RLS policies that let anyone read only the active public theme, let
  `theme.view` users inspect the library/history, and require `theme.edit` for
  every mutation;
- realtime publication for active-theme propagation.

The single-tenant key is currently `global`. It is present in every query,
uniqueness constraint, advisory lock, asset path, and active-theme index so a
future tenant resolver can replace it without a schema redesign.

The migration reads the old `app_settings.theme.preset` value once to choose
the initial template. The legacy setting remains intact for rollback but is no
longer the runtime source.

## Theme document

`constants/theme-config.ts` owns schema version 2:

```text
ThemeConfiguration
├── schemaVersion
├── basedOnPresetId
├── branding
│   ├── appName / websiteName / shortName / tagline
│   └── logoUrl / logoLightUrl / logoDarkUrl / faviconUrl
├── colors
│   ├── light: AppColors
│   └── dark: AppColors
└── tokens
    ├── spacing
    ├── radii
    ├── borders
    ├── shadows
    └── typography
```

The normalizer is the trust boundary for database, cache, and imported JSON.
It:

- accepts only known theme presets and semantic token keys;
- validates HEX, RGB(A), and HSL(A) colors;
- bounds every numeric foundation token;
- limits branding text and asset URL values;
- repairs partial older documents with safe template values;
- always emits the current strongly typed schema.

Components never parse theme documents. They consume the stable context
contract from `useAppTheme()`.

## Semantic tokens

The color contract in `constants/theme.ts` covers:

- application, card, modal, table, elevated, and muted surfaces;
- heading, primary, secondary, muted, disabled, and link text;
- borders, dividers, focus, hover, active, selected, and disabled states;
- input text, placeholder, background, border, focus, and disabled states;
- sidebar and navbar surfaces, labels, borders, and active navigation;
- primary, secondary, outline, ghost, and destructive button states;
- controls plus success, warning, danger, and info feedback;
- shadows, overlays, skeletons, selection, and authentication decoration.

On web, colors become kebab-cased variables such as
`--color-sidebar-active-foreground`. Spacing and radii become `--space-*` and
`--radius-*`; font stacks become `--font-sans` and `--font-mono`.

When a new shared component is added:

1. Reuse an existing semantic role when its purpose matches.
2. If a new role is genuinely required, add it to both default palettes in
   `constants/theme.ts`.
3. Add its derivation to `createPalette` in `constants/theme-presets.ts`.
4. Register it in the appropriate `themeColorGroups` section.
5. Add an essential foreground/background pair to the contrast audit if
   applicable.
6. Run `npm run check` and `npm run build:web`.

No Theme Settings page change is needed for a token registered in an existing
group.

## Management interface

Users with `theme.edit` can:

- create, edit, duplicate, activate, and safely delete inactive themes;
- apply Default, Modern, Corporate, or Minimal as an editable starting point;
- edit every light and dark semantic color using HEX, RGB, or HSL;
- use native web color input or cross-platform quick swatches;
- reset individual colors to the selected preset;
- edit application names, tagline, typography, spacing, radii, borders, and
  elevation;
- upload, preview, replace, or clear default/light/dark logos and favicon;
- import and export portable JSON documents;
- inspect live WCAG contrast warnings;
- preview all pending changes globally before publishing.

Unsaved state is explicit. Actions that replace a draft require confirmation.
Non-editors can inspect the active configuration and change only their personal
display mode.

## Branding assets

`lib/branding-assets.ts` uses Expo SDK 54 first-party APIs:

- Document Picker filters supported formats;
- SVG markup is preserved and rejected if executable content is detected;
- raster logos are capped at 1600 px wide;
- raster favicons are capped at 512 px wide;
- JPEG/WebP are compressed while PNG remains lossless;
- bytes are uploaded as an `ArrayBuffer`, which is the supported Supabase
  React Native upload path;
- Expo Image renders remote PNG, JPEG, WebP, and SVG consistently on web,
  Android, and iOS.

Uploaded files use immutable cache headers and unique paths. Clearing a field
does not immediately delete its old object because historical theme versions
may still reference it.

Runtime branding updates the in-app logo/name, shell breadcrumb, login prompt,
browser title, application-name metadata, theme color, and dynamic favicon.
The installed native app label, launcher icon, and splash assets remain Expo
build-time values in `app.json`; mobile operating systems do not allow those to
be replaced by a downloaded runtime setting.

## Accessibility and safety

The editor audits essential WCAG combinations in both modes. Normal text uses a
4.5:1 target; focus indicators and placeholder guidance use 3:1. Warnings are
visible but do not block intentional brand decisions.

Authorization is enforced twice:

- the client hides/disables mutation controls without `theme.edit`;
- security-definer RPCs, Storage policies, and RLS reject direct unauthorized
  requests.

Theme names, tenant keys, configuration type/version/size, active uniqueness,
system-theme deletion, and active-theme deletion are also enforced in
PostgreSQL. Configuration saves and activation use a tenant-scoped advisory
lock, preventing two concurrent requests from creating duplicate active rows.
Saves also carry the editor's expected version, so a stale administrator draft
cannot silently overwrite a newer published version.

## Operations

Apply migrations in timestamp order:

```bash
supabase db push
```

If synchronization reports `PGRST205`, the client is reaching a Supabase
project where `application_themes` has not been migrated or PostgREST has not
reloaded its schema. Verify `EXPO_PUBLIC_SUPABASE_URL`, apply migration 005,
and use Retry sync. RLS errors are reported separately and should be diagnosed
through the user's `theme.view`/`theme.edit` effective permissions.

For transient network failures, the validated cache remains active. Retries
resume on browser connectivity, native app focus, realtime reconnect, or the
manual Retry action. Backend diagnostic detail is logged only in development.

## Future extension points

The existing schema can add tenant resolution, user overrides, scheduled
activation, marketplace metadata, custom fonts, icon packs, approval
workflows, and explicit restore RPCs without changing component consumption.
The intended resolution order is:

```text
built-in defaults < preset template < tenant theme < user display mode
```

Keep the provider output stable and evolve the document normalizer whenever a
new schema version is introduced.
