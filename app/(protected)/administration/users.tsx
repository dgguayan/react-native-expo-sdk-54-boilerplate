import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";

import { UserAccessModal } from "@/components/administration/UserAccessModal";
import { PermissionScreen } from "@/components/auth/PermissionScreen";
import { Button } from "@/components/Button";
import { StateView } from "@/components/feedback/StateView";
import { Input } from "@/components/Input";
import { Screen } from "@/components/layout/Screen";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { PERMISSIONS } from "@/constants/authorization";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import {
  fetchManagedRoles,
  fetchManagedUsers,
  type ManagedRole,
  type ManagedUser,
} from "@/lib/authorization-admin";
import { useAppTheme } from "@/providers/ThemeProvider";

const PAGE_SIZE = 20;

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "U";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words.at(-1)?.[0] ?? ""}`.toUpperCase();
}

export default function UsersAdministrationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string | string[] }>();
  const roleFilter = Array.isArray(params.role) ? params.role[0] : params.role;
  const { colors, tokens } = useAppTheme();
  const responsive = useResponsiveLayout();
  const [roles, setRoles] = useState<ManagedRole[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);

  const loadRoles = useCallback(async () => {
    setRolesLoading(true);
    const result = await fetchManagedRoles();
    setRolesLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setRoles(result.data);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await fetchManagedUsers({
      offset,
      pageSize: PAGE_SIZE,
      roleSlug: roleFilter,
      search: query,
    });
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setUsers(result.data.items);
    setTotal(result.data.total);
  }, [offset, query, roleFilter]);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  useEffect(() => {
    const timer = setTimeout(() => void loadUsers(), 250);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  useEffect(() => setOffset(0), [query, roleFilter]);

  const filteredRole = useMemo(
    () => roles.find((role) => role.slug === roleFilter),
    [roleFilter, roles],
  );
  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <PermissionScreen permission={PERMISSIONS.viewUsers}>
      <Screen
        action={<Badge label={`${total} users`} tone="neutral" />}
        description="Search authenticated accounts, inspect effective permissions, and manage role assignments."
        title="Users"
      >
        <View style={{ gap: responsive.sectionGap }}>
          <View
            style={{
              flexDirection: responsive.isCompact ? "column" : "row",
              alignItems: responsive.isCompact ? "stretch" : "flex-end",
              gap: tokens.spacing.sm,
            }}
          >
            <View style={{ minWidth: 220, maxWidth: 480, flex: 1 }}>
              <Input
                accessibilityLabel="Search users"
                autoCapitalize="none"
                autoCorrect={false}
                icon="search-outline"
                onChangeText={setQuery}
                placeholder="Search name, email, or user ID"
                value={query}
              />
            </View>
            {roleFilter ? (
              <Button
                icon="close-outline"
                onPress={() =>
                  router.replace("/(protected)/administration/users")
                }
                title={`Role: ${filteredRole?.name ?? roleFilter}`}
                variant="secondary"
              />
            ) : null}
          </View>

          {error ? (
            <StateView
              action={
                <Button
                  icon="refresh-outline"
                  onPress={() => {
                    void loadRoles();
                    void loadUsers();
                  }}
                  title="Retry"
                />
              }
              description={error}
              icon="warning-outline"
              title="Users could not be loaded"
              tone="danger"
            />
          ) : loading || rolesLoading ? (
            <StateView
              description="Loading users and their effective access."
              icon="sync-outline"
              title="Loading users"
            />
          ) : users.length === 0 ? (
            <StateView
              description="Try another search term or remove the active role filter."
              icon="people-outline"
              title="No matching users"
            />
          ) : (
            <Card padded={false} style={{ overflow: "hidden" }}>
              {users.map((managedUser, index) => {
                const compact = responsive.contentWidth < 680;
                return (
                  <View
                    key={managedUser.id}
                    style={{
                      minHeight: compact ? 86 : 76,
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
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        flexGrow: 0,
                        flexShrink: 0,
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: tokens.radii.full,
                        backgroundColor:
                          index % 2 === 0
                            ? colors.brandSoft
                            : colors.accent,
                      }}
                    >
                      <Text
                        style={{
                          color:
                            index % 2 === 0
                              ? colors.brand
                              : colors.foreground,
                          fontSize: 11,
                          fontWeight: "700",
                        }}
                      >
                        {initials(managedUser.displayName)}
                      </Text>
                    </View>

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
                          numberOfLines={1}
                          style={{
                            color: colors.foreground,
                            fontSize: 14,
                            fontWeight: "700",
                          }}
                        >
                          {managedUser.displayName}
                        </Text>
                        <Badge
                          label={
                            managedUser.emailConfirmed
                              ? "Verified"
                              : "Pending"
                          }
                          tone={
                            managedUser.emailConfirmed
                              ? "success"
                              : "warning"
                          }
                        />
                      </View>
                      <Text
                        numberOfLines={1}
                        style={{
                          marginTop: 3,
                          color: colors.foregroundMuted,
                          fontSize: 12,
                        }}
                      >
                        {managedUser.email ?? managedUser.id}
                      </Text>
                      <View
                        style={{
                          marginTop: tokens.spacing.xs,
                          flexDirection: "row",
                          flexWrap: "wrap",
                          gap: 4,
                        }}
                      >
                        {managedUser.roles.slice(0, compact ? 2 : 4).map((role) => (
                          <Badge
                            key={role.id}
                            label={role.name}
                            tone={role.isSuperAdmin ? "danger" : "neutral"}
                          />
                        ))}
                        {managedUser.roles.length > (compact ? 2 : 4) ? (
                          <Badge
                            label={`+${managedUser.roles.length - (compact ? 2 : 4)}`}
                            tone="neutral"
                          />
                        ) : null}
                      </View>
                    </View>

                    {!compact ? (
                      <Badge
                        label={`${managedUser.permissionSlugs.length} permissions`}
                        tone="brand"
                      />
                    ) : null}
                    <IconButton
                      icon="key-outline"
                      label={`View access for ${managedUser.displayName}`}
                      onPress={() => setSelectedUser(managedUser)}
                    />
                  </View>
                );
              })}
            </Card>
          )}

          {!loading && total > 0 ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: tokens.spacing.sm,
              }}
            >
              <Button
                disabled={offset === 0}
                icon="chevron-back-outline"
                onPress={() =>
                  setOffset((current) => Math.max(0, current - PAGE_SIZE))
                }
                title="Previous"
                variant="secondary"
              />
              <Text
                style={{ color: colors.foregroundMuted, fontSize: 12 }}
              >
                Page {page} of {pageCount}
              </Text>
              <Button
                disabled={offset + PAGE_SIZE >= total}
                icon="chevron-forward-outline"
                onPress={() => setOffset((current) => current + PAGE_SIZE)}
                title="Next"
                variant="secondary"
              />
            </View>
          ) : null}
        </View>
      </Screen>

      <UserAccessModal
        onClose={() => setSelectedUser(null)}
        onSaved={() => void loadUsers()}
        roles={roles}
        user={selectedUser}
        visible={Boolean(selectedUser)}
      />
    </PermissionScreen>
  );
}
