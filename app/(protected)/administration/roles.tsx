import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";

import { AdministrationModal } from "@/components/administration/AdministrationModal";
import {
  RoleEditorModal,
  type RoleEditorMode,
} from "@/components/administration/RoleEditorModal";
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
  deleteManagedRole,
  fetchManagedPermissions,
  fetchManagedRoles,
  type ManagedPermission,
  type ManagedRole,
  setDefaultManagedRole,
} from "@/lib/authorization-admin";
import { useAuth } from "@/providers/AuthProvider";
import { useAppTheme } from "@/providers/ThemeProvider";

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function RolesAdministrationScreen() {
  const router = useRouter();
  const { colors, tokens } = useAppTheme();
  const responsive = useResponsiveLayout();
  const { can, hasRole } = useAuth();
  const isSuperAdmin = hasRole(SYSTEM_ROLES.superAdmin);
  const [roles, setRoles] = useState<ManagedRole[]>([]);
  const [permissions, setPermissions] = useState<ManagedPermission[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<{
    mode: RoleEditorMode;
    role: ManagedRole | null;
  } | null>(null);
  const [deleteRole, setDeleteRole] = useState<ManagedRole | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [roleResult, permissionResult] = await Promise.all([
      fetchManagedRoles(),
      fetchManagedPermissions(),
    ]);
    setLoading(false);

    if (roleResult.error || permissionResult.error) {
      setError(roleResult.error ?? permissionResult.error);
      return;
    }

    setRoles(roleResult.data);
    setPermissions(permissionResult.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleRoles = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return roles;
    return roles.filter(
      (role) =>
        role.name.toLowerCase().includes(normalized) ||
        role.slug.toLowerCase().includes(normalized) ||
        role.description?.toLowerCase().includes(normalized),
    );
  }, [query, roles]);

  const makeDefault = async (role: ManagedRole) => {
    setWorking(true);
    setError(null);
    const result = await setDefaultManagedRole(role.id);
    setWorking(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    await load();
  };

  const confirmDelete = async () => {
    if (!deleteRole) return;
    setWorking(true);
    setError(null);
    const result = await deleteManagedRole(deleteRole.id);
    setWorking(false);
    if (result.error) {
      setError(result.error);
      setDeleteRole(null);
      return;
    }
    setDeleteRole(null);
    await load();
  };

  return (
    <PermissionScreen permission={PERMISSIONS.viewRoles}>
      <Screen
        action={
          can(PERMISSIONS.createRoles) ? (
            <Button
              icon="add-outline"
              onPress={() => setEditor({ mode: "create", role: null })}
              title="Create role"
            />
          ) : null
        }
        description="Create reusable access policies and assign permissions without changing application code."
        title="Roles"
      >
        <View style={{ gap: responsive.sectionGap }}>
          <View style={{ width: "100%", maxWidth: 460 }}>
            <Input
              accessibilityLabel="Search roles"
              autoCorrect={false}
              icon="search-outline"
              onChangeText={setQuery}
              placeholder="Search roles"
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
              title="Roles could not be loaded"
              tone="danger"
            />
          ) : loading ? (
            <StateView
              description="Loading role definitions and permission counts."
              icon="sync-outline"
              title="Loading roles"
            />
          ) : visibleRoles.length === 0 ? (
            <StateView
              description="Try another search or create the first custom role."
              icon="shield-outline"
              title="No matching roles"
            />
          ) : (
            <Card padded={false} style={{ overflow: "hidden" }}>
              {visibleRoles.map((role, index) => {
                const compact = responsive.contentWidth < 720;
                const canManageRole =
                  isSuperAdmin ||
                  (!role.isSuperAdmin &&
                    role.permissionSlugs.every((permission) =>
                      can(permission),
                    ));
                return (
                  <View
                    key={role.id}
                    style={{
                      gap: tokens.spacing.sm,
                      borderTopWidth:
                        index === 0 ? 0 : tokens.borders.thin,
                      borderTopColor: colors.border,
                      padding: responsive.isCompact
                        ? tokens.spacing.sm
                        : tokens.spacing.md,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: compact ? "column" : "row",
                        alignItems: compact ? "stretch" : "center",
                        gap: tokens.spacing.md,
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
                              fontSize: 15,
                              fontWeight: "700",
                            }}
                          >
                            {role.name}
                          </Text>
                          {role.isSuperAdmin ? (
                            <Badge label="Super Admin" tone="danger" />
                          ) : role.isSystem ? (
                            <Badge label="System" tone="info" />
                          ) : null}
                          {role.isDefault ? (
                            <Badge label="Default" tone="success" />
                          ) : null}
                        </View>
                        <Text
                          numberOfLines={2}
                          style={{
                            marginTop: 4,
                            color: colors.foregroundMuted,
                            fontSize: 12,
                            lineHeight: 18,
                          }}
                        >
                          {role.description || "No description provided."}
                        </Text>
                        <Text
                          style={{
                            marginTop: 5,
                            color: colors.foregroundSubtle,
                            fontSize: 10,
                          }}
                        >
                          {role.slug} · Created {formatDate(role.createdAt)}
                        </Text>
                      </View>

                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          alignItems: "center",
                          gap: tokens.spacing.xs,
                        }}
                      >
                        <Button
                          onPress={() =>
                            router.navigate({
                              pathname:
                                "/(protected)/administration/users",
                              params: { role: role.slug },
                            })
                          }
                          title={`${role.userCount} users`}
                          variant="ghost"
                        />
                        <Badge
                          label={`${role.permissionSlugs.length} permissions`}
                          tone="neutral"
                        />
                        {can(PERMISSIONS.editRoles) &&
                        canManageRole &&
                        role.isDefaultEligible &&
                        !role.isDefault ? (
                          <IconButton
                            disabled={working}
                            icon="star-outline"
                            label={`Make ${role.name} the default role`}
                            onPress={() => void makeDefault(role)}
                          />
                        ) : null}
                        {can(PERMISSIONS.editRoles) && canManageRole ? (
                          <IconButton
                            icon="create-outline"
                            label={`Edit ${role.name}`}
                            onPress={() =>
                              setEditor({ mode: "edit", role })
                            }
                          />
                        ) : null}
                        {can(PERMISSIONS.createRoles) && canManageRole ? (
                          <IconButton
                            icon="copy-outline"
                            label={`Clone ${role.name}`}
                            onPress={() =>
                              setEditor({ mode: "clone", role })
                            }
                          />
                        ) : null}
                        {can(PERMISSIONS.deleteRoles) &&
                        canManageRole &&
                        !role.isSystem &&
                        !role.isDefault ? (
                          <IconButton
                            icon="trash-outline"
                            label={`Delete ${role.name}`}
                            onPress={() => setDeleteRole(role)}
                          />
                        ) : null}
                      </View>
                    </View>
                  </View>
                );
              })}
            </Card>
          )}
        </View>
      </Screen>

      <RoleEditorModal
        mode={editor?.mode ?? "create"}
        onClose={() => setEditor(null)}
        onSaved={() => void load()}
        permissions={permissions}
        role={editor?.role ?? null}
        visible={Boolean(editor)}
      />

      <AdministrationModal
        description="This action is permanent. Roles with assigned users, system roles, and the default role are protected."
        footer={
          <>
            <Button
              disabled={working}
              onPress={() => setDeleteRole(null)}
              title="Cancel"
              variant="ghost"
            />
            <Button
              icon="trash-outline"
              loading={working}
              onPress={() => void confirmDelete()}
              title="Delete role"
              variant="danger"
            />
          </>
        }
        onClose={() => setDeleteRole(null)}
        title={`Delete ${deleteRole?.name ?? "role"}?`}
        visible={Boolean(deleteRole)}
        width={520}
      >
        <Text
          style={{
            color: colors.foregroundMuted,
            fontSize: 13,
            lineHeight: 20,
          }}
        >
          Confirm that no users still depend on this role before deleting it.
        </Text>
      </AdministrationModal>
    </PermissionScreen>
  );
}
