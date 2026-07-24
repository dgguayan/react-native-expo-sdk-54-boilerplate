import { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";

import { AdministrationModal } from "@/components/administration/AdministrationModal";
import {
  formatPermissionModule,
} from "@/components/administration/PermissionEditor";
import { PermissionFormModal } from "@/components/administration/PermissionFormModal";
import { PermissionScreen } from "@/components/auth/PermissionScreen";
import { Button } from "@/components/Button";
import { StateView } from "@/components/feedback/StateView";
import { Input } from "@/components/Input";
import { Screen } from "@/components/layout/Screen";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { PERMISSIONS, SYSTEM_ROLES } from "@/constants/authorization";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import {
  deleteManagedPermission,
  fetchManagedPermissions,
  type ManagedPermission,
} from "@/lib/authorization-admin";
import { useAuth } from "@/providers/AuthProvider";
import { useAppTheme } from "@/providers/ThemeProvider";

interface PermissionGroup {
  module: string;
  permissions: ManagedPermission[];
}

export default function PermissionsAdministrationScreen() {
  const { colors, tokens } = useAppTheme();
  const responsive = useResponsiveLayout();
  const { can, hasRole } = useAuth();
  const isSuperAdmin = hasRole(SYSTEM_ROLES.superAdmin);
  const [permissions, setPermissions] = useState<ManagedPermission[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formPermission, setFormPermission] =
    useState<ManagedPermission | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [deletePermission, setDeletePermission] =
    useState<ManagedPermission | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await fetchManagedPermissions();
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setPermissions(result.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo<PermissionGroup[]>(() => {
    const normalized = query.trim().toLowerCase();
    const grouped = new Map<string, ManagedPermission[]>();
    permissions.forEach((permission) => {
      if (
        normalized &&
        !permission.slug.toLowerCase().includes(normalized) &&
        !permission.name.toLowerCase().includes(normalized) &&
        !permission.module.toLowerCase().includes(normalized)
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

  const confirmDelete = async () => {
    if (!deletePermission) return;
    setWorking(true);
    setError(null);
    const result = await deleteManagedPermission(deletePermission.id);
    setWorking(false);
    if (result.error) {
      setError(result.error);
      setDeletePermission(null);
      return;
    }
    setDeletePermission(null);
    await load();
  };

  return (
    <PermissionScreen permission={PERMISSIONS.viewPermissions}>
      <Screen
        action={
          can(PERMISSIONS.createPermissions) ? (
            <Button
              icon="add-outline"
              onPress={() => {
                setFormPermission(null);
                setFormVisible(true);
              }}
              title="Register permission"
            />
          ) : null
        }
        description="A centralized resource.action catalog consumed automatically by role editors and authorization policies."
        title="Permissions"
      >
        <View style={{ gap: responsive.sectionGap }}>
          <View style={{ width: "100%", maxWidth: 460 }}>
            <Input
              accessibilityLabel="Search permissions"
              autoCorrect={false}
              icon="search-outline"
              onChangeText={setQuery}
              placeholder="Search module, name, or slug"
              value={query}
            />
          </View>

          {error ? (
            <StateView
              action={
                <Button
                  icon="refresh-outline"
                  onPress={() => void load()}
                  title="Retry"
                />
              }
              description={error}
              icon="warning-outline"
              title="Permissions could not be loaded"
              tone="danger"
            />
          ) : loading ? (
            <StateView
              description="Loading the registered permission catalog."
              icon="sync-outline"
              title="Loading permissions"
            />
          ) : groups.length === 0 ? (
            <StateView
              description="Try another search or register a custom permission."
              icon="key-outline"
              title="No matching permissions"
            />
          ) : (
            groups.map((group) => (
              <Card key={group.module} padded={false} style={{ overflow: "hidden" }}>
                <View
                  style={{
                    minHeight: 52,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: tokens.spacing.sm,
                    borderBottomWidth: tokens.borders.thin,
                    borderBottomColor: colors.border,
                    backgroundColor: colors.surfaceMuted,
                    paddingHorizontal: tokens.spacing.md,
                  }}
                >
                  <Text
                    style={{
                      color: colors.foreground,
                      fontSize: 15,
                      fontWeight: "700",
                    }}
                  >
                    {formatPermissionModule(group.module)}
                  </Text>
                  <Badge
                    label={`${group.permissions.length} permissions`}
                    tone="neutral"
                  />
                </View>
                {group.permissions.map((permission, index) => (
                  <View
                    key={permission.id}
                    style={{
                      minHeight: 66,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: tokens.spacing.sm,
                      borderTopWidth:
                        index === 0 ? 0 : tokens.borders.thin,
                      borderTopColor: colors.border,
                      paddingHorizontal: responsive.isCompact
                        ? tokens.spacing.sm
                        : tokens.spacing.md,
                      paddingVertical: tokens.spacing.sm,
                    }}
                  >
                    <View style={{ minWidth: 0, flex: 1 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          alignItems: "center",
                          gap: tokens.spacing.xs,
                        }}
                      >
                        <Text
                          style={{
                            color: colors.foreground,
                            fontSize: 13,
                            fontWeight: "700",
                          }}
                        >
                          {permission.name}
                        </Text>
                        {permission.isSystem ? (
                          <Badge label="System" tone="info" />
                        ) : (
                          <Badge label="Custom" tone="brand" />
                        )}
                      </View>
                      <Text
                        numberOfLines={2}
                        style={{
                          marginTop: 3,
                          color: colors.foregroundMuted,
                          fontSize: 11,
                          lineHeight: 16,
                        }}
                      >
                        {permission.description ?? permission.slug}
                      </Text>
                      <Text
                        style={{
                          marginTop: 3,
                          color: colors.foregroundSubtle,
                          fontSize: 10,
                        }}
                      >
                        {permission.slug} · {permission.roleCount} roles
                      </Text>
                    </View>
                    {!permission.isSystem &&
                    (isSuperAdmin || can(permission.slug)) &&
                    can(PERMISSIONS.editPermissions) ? (
                      <IconButton
                        icon="create-outline"
                        label={`Edit ${permission.name}`}
                        onPress={() => {
                          setFormPermission(permission);
                          setFormVisible(true);
                        }}
                      />
                    ) : null}
                    {!permission.isSystem &&
                    (isSuperAdmin || can(permission.slug)) &&
                    can(PERMISSIONS.deletePermissions) ? (
                      <IconButton
                        icon="trash-outline"
                        label={`Delete ${permission.name}`}
                        onPress={() => setDeletePermission(permission)}
                      />
                    ) : null}
                  </View>
                ))}
              </Card>
            ))
          )}
        </View>
      </Screen>

      <PermissionFormModal
        onClose={() => setFormVisible(false)}
        onSaved={() => void load()}
        permission={formPermission}
        visible={formVisible}
      />

      <AdministrationModal
        description="System permissions are protected. Custom permissions must be removed from every role before deletion."
        footer={
          <>
            <Button
              disabled={working}
              onPress={() => setDeletePermission(null)}
              title="Cancel"
              variant="ghost"
            />
            <Button
              icon="trash-outline"
              loading={working}
              onPress={() => void confirmDelete()}
              title="Delete permission"
              variant="danger"
            />
          </>
        }
        onClose={() => setDeletePermission(null)}
        title={`Delete ${deletePermission?.name ?? "permission"}?`}
        visible={Boolean(deletePermission)}
        width={540}
      >
        <Text
          style={{
            color: colors.foregroundMuted,
            fontSize: 13,
            lineHeight: 20,
          }}
        >
          Deleting a permission removes it from the catalog permanently. Its
          stable slug should no longer be referenced by a page or backend policy.
        </Text>
      </AdministrationModal>
    </PermissionScreen>
  );
}
