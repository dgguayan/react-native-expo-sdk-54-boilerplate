import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import type { ManagedPermission } from "@/lib/authorization-admin";
import { useAppTheme } from "@/providers/ThemeProvider";

interface PermissionEditorProps {
  disabled?: boolean;
  onChange: (permissionSlugs: string[]) => void;
  permissions: readonly ManagedPermission[];
  selectedSlugs: readonly string[];
}

interface PermissionGroup {
  module: string;
  permissions: ManagedPermission[];
}

export function formatPermissionModule(module: string): string {
  return module
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function PermissionEditor({
  disabled = false,
  onChange,
  permissions,
  selectedSlugs,
}: PermissionEditorProps) {
  const { colors, tokens } = useAppTheme();
  const [query, setQuery] = useState("");
  const [expandedModules, setExpandedModules] = useState<Set<string>>(
    () => new Set(permissions.map((permission) => permission.module)),
  );
  const selectedSet = useMemo(
    () => new Set(selectedSlugs),
    [selectedSlugs],
  );

  useEffect(() => {
    setExpandedModules((current) => {
      const next = new Set(current);
      permissions.forEach((permission) => next.add(permission.module));
      return next;
    });
  }, [permissions]);

  const groups = useMemo<PermissionGroup[]>(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const grouped = new Map<string, ManagedPermission[]>();

    permissions.forEach((permission) => {
      if (
        normalizedQuery &&
        !permission.name.toLowerCase().includes(normalizedQuery) &&
        !permission.slug.toLowerCase().includes(normalizedQuery) &&
        !permission.module.toLowerCase().includes(normalizedQuery)
      ) {
        return;
      }

      const existing = grouped.get(permission.module) ?? [];
      existing.push(permission);
      grouped.set(permission.module, existing);
    });

    return [...grouped.entries()].map(([module, modulePermissions]) => ({
      module,
      permissions: modulePermissions,
    }));
  }, [permissions, query]);

  const commit = (next: Set<string>) => {
    onChange([...next].sort());
  };

  const togglePermission = (slug: string) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    if (next.has(slug)) next.delete(slug);
    else next.add(slug);
    commit(next);
  };

  const setModule = (group: PermissionGroup, enabled: boolean) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    group.permissions.forEach((permission) => {
      if (enabled) next.add(permission.slug);
      else next.delete(permission.slug);
    });
    commit(next);
  };

  return (
    <View style={{ gap: tokens.spacing.md }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "flex-end",
          gap: tokens.spacing.sm,
        }}
      >
        <View style={{ minWidth: 220, flex: 1 }}>
          <Input
            accessibilityLabel="Search permissions"
            autoCorrect={false}
            icon="search-outline"
            onChangeText={setQuery}
            placeholder="Search permissions"
            value={query}
          />
        </View>
        <Button
          disabled={disabled}
          onPress={() =>
            commit(new Set(permissions.map((permission) => permission.slug)))
          }
          title="Enable all"
          variant="secondary"
        />
        <Button
          disabled={disabled}
          onPress={() => commit(new Set())}
          title="Clear all"
          variant="ghost"
        />
      </View>

      {groups.length === 0 ? (
        <Text
          style={{
            color: colors.foregroundMuted,
            fontSize: 13,
            textAlign: "center",
          }}
        >
          No permissions match this search.
        </Text>
      ) : null}

      {groups.map((group) => {
        const expanded = expandedModules.has(group.module);
        const selectedCount = group.permissions.filter((permission) =>
          selectedSet.has(permission.slug),
        ).length;
        const allSelected =
          group.permissions.length > 0 &&
          selectedCount === group.permissions.length;

        return (
          <View
            key={group.module}
            style={{
              overflow: "hidden",
              borderWidth: tokens.borders.thin,
              borderColor: colors.border,
              borderRadius: tokens.radii.lg,
              backgroundColor: colors.surface,
            }}
          >
            <View
              style={{
                minHeight: 52,
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing.sm,
                backgroundColor: colors.surfaceMuted,
                paddingHorizontal: tokens.spacing.sm,
              }}
            >
              <Pressable
                accessibilityLabel={`${expanded ? "Collapse" : "Expand"} ${formatPermissionModule(group.module)} permissions`}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() =>
                  setExpandedModules((current) => {
                    const next = new Set(current);
                    if (next.has(group.module)) next.delete(group.module);
                    else next.add(group.module);
                    return next;
                  })
                }
                style={({ pressed }) => ({
                  minWidth: 0,
                  minHeight: 44,
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing.sm,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Ionicons
                  color={colors.foregroundMuted}
                  name={expanded ? "chevron-down" : "chevron-forward"}
                  size={17}
                />
                <View style={{ minWidth: 0, flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: colors.foreground,
                      fontSize: 14,
                      fontWeight: "700",
                    }}
                  >
                    {formatPermissionModule(group.module)}
                  </Text>
                  <Text
                    style={{
                      marginTop: 2,
                      color: colors.foregroundMuted,
                      fontSize: 11,
                    }}
                  >
                    {selectedCount} of {group.permissions.length} enabled
                  </Text>
                </View>
              </Pressable>
              <Button
                disabled={disabled}
                onPress={() => setModule(group, !allSelected)}
                title={allSelected ? "Clear" : "Select all"}
                variant="ghost"
              />
            </View>

            {expanded
              ? group.permissions.map((permission, index) => {
                  const selected = selectedSet.has(permission.slug);
                  return (
                    <Pressable
                      key={permission.slug}
                      accessibilityHint={permission.description ?? undefined}
                      accessibilityLabel={permission.name}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected, disabled }}
                      disabled={disabled}
                      onPress={() => togglePermission(permission.slug)}
                      style={({ pressed }) => ({
                        minHeight: 56,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: tokens.spacing.sm,
                        borderTopWidth:
                          index === 0 ? 0 : tokens.borders.thin,
                        borderTopColor: colors.border,
                        backgroundColor: pressed
                          ? colors.accent
                          : "transparent",
                        paddingHorizontal: tokens.spacing.md,
                        paddingVertical: tokens.spacing.sm,
                        opacity: disabled ? 0.58 : 1,
                      })}
                    >
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          flexGrow: 0,
                          flexShrink: 0,
                          alignItems: "center",
                          justifyContent: "center",
                          borderWidth: tokens.borders.thin,
                          borderColor: selected
                            ? colors.controlActive
                            : colors.controlBorder,
                          borderRadius: tokens.radii.sm,
                          backgroundColor: selected
                            ? colors.controlActive
                            : colors.input,
                        }}
                      >
                        {selected ? (
                          <Ionicons
                            color={colors.onBrand}
                            name="checkmark"
                            size={16}
                          />
                        ) : null}
                      </View>
                      <View style={{ minWidth: 0, flex: 1 }}>
                        <Text
                          style={{
                            color: colors.foreground,
                            fontSize: 13,
                            fontWeight: "600",
                          }}
                        >
                          {permission.name}
                        </Text>
                        <Text
                          numberOfLines={2}
                          style={{
                            marginTop: 2,
                            color: colors.foregroundMuted,
                            fontSize: 11,
                            lineHeight: 16,
                          }}
                        >
                          {permission.description ?? permission.slug}
                        </Text>
                      </View>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: colors.foregroundSubtle,
                          fontSize: 10,
                        }}
                      >
                        {permission.action}
                      </Text>
                    </Pressable>
                  );
                })
              : null}
          </View>
        );
      })}
    </View>
  );
}
