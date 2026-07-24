import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { AdministrationModal } from "@/components/administration/AdministrationModal";
import { formatPermissionModule } from "@/components/administration/PermissionEditor";
import { Button } from "@/components/Button";
import { Badge } from "@/components/ui/Badge";
import { PERMISSIONS, SYSTEM_ROLES } from "@/constants/authorization";
import {
  type ManagedRole,
  type ManagedUser,
  replaceManagedUserRoles,
} from "@/lib/authorization-admin";
import { useAuth } from "@/providers/AuthProvider";
import { useAppTheme } from "@/providers/ThemeProvider";

interface UserAccessModalProps {
  onClose: () => void;
  onSaved: () => void;
  roles: readonly ManagedRole[];
  user: ManagedUser | null;
  visible: boolean;
}

export function UserAccessModal({
  onClose,
  onSaved,
  roles,
  user,
  visible,
}: UserAccessModalProps) {
  const { colors, tokens } = useAppTheme();
  const {
    can,
    hasRole,
    refreshAuthorization,
    user: currentUser,
  } = useAuth();
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canAssign = can(PERMISSIONS.assignUserRoles);
  const isSuperAdmin = hasRole(SYSTEM_ROLES.superAdmin);
  const targetExceedsAuthority =
    !isSuperAdmin &&
    Boolean(
      user?.roles.some((role) => role.isSuperAdmin) ||
        user?.permissionSlugs.some((permission) => !can(permission)),
    );
  const canManageTarget = canAssign && !targetExceedsAuthority;

  useEffect(() => {
    if (!visible) return;
    setSelectedRoleIds(user?.roles.map((role) => role.id) ?? []);
    setError(null);
    setSaving(false);
  }, [user, visible]);

  const effectivePermissionSlugs = useMemo(() => {
    const selected = new Set(selectedRoleIds);
    return [
      ...new Set(
        roles
          .filter((role) => selected.has(role.id))
          .flatMap((role) => role.permissionSlugs),
      ),
    ].sort();
  }, [roles, selectedRoleIds]);

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, string[]>();
    effectivePermissionSlugs.forEach((slug) => {
      const module = slug.split(".")[0] || "other";
      const existing = groups.get(module) ?? [];
      existing.push(slug);
      groups.set(module, existing);
    });
    return [...groups.entries()];
  }, [effectivePermissionSlugs]);

  const canAssignRole = (role: ManagedRole) =>
    isSuperAdmin ||
    (!role.isSuperAdmin &&
      role.permissionSlugs.every((permission) => can(permission)));

  const toggleRole = (role: ManagedRole) => {
    if (!canManageTarget || !canAssignRole(role)) return;
    setSelectedRoleIds((current) =>
      current.includes(role.id)
        ? current.filter((roleId) => roleId !== role.id)
        : [...current, role.id],
    );
    setError(null);
  };

  const save = async () => {
    if (!user) return;
    if (selectedRoleIds.length === 0) {
      setError("Select at least one role.");
      return;
    }

    const currentlyAdministrative = user.permissionSlugs.some(
      (permission) =>
        permission === PERMISSIONS.editRoles ||
        permission === PERMISSIONS.assignUserRoles,
    );
    const remainsAdministrative = effectivePermissionSlugs.some(
      (permission) =>
        permission === PERMISSIONS.editRoles ||
        permission === PERMISSIONS.assignUserRoles,
    );
    if (
      user.id === currentUser?.id &&
      currentlyAdministrative &&
      !remainsAdministrative
    ) {
      setError("You cannot remove your own final administrative access.");
      return;
    }

    setSaving(true);
    setError(null);
    const result = await replaceManagedUserRoles(user.id, selectedRoleIds);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }

    if (user.id === currentUser?.id) {
      await refreshAuthorization();
    }
    onSaved();
    onClose();
  };

  return (
    <AdministrationModal
      description="Role changes are checked by the database and propagate to active sessions."
      footer={
        <>
          <Button onPress={onClose} title="Close" variant="ghost" />
          {canManageTarget ? (
            <Button
              icon="shield-checkmark-outline"
              loading={saving}
              onPress={() => void save()}
              title="Save role assignments"
            />
          ) : null}
        </>
      }
      onClose={onClose}
      title={`Access for ${user?.displayName ?? "user"}`}
      visible={visible}
      width={780}
    >
      <View style={{ gap: tokens.spacing.lg }}>
        <View>
          <Text
            style={{
              color: colors.foreground,
              fontSize: 14,
              fontWeight: "700",
            }}
          >
            Assigned roles
          </Text>
          <Text
            style={{
              marginTop: 3,
              color: colors.foregroundMuted,
              fontSize: 12,
              lineHeight: 18,
            }}
          >
            {targetExceedsAuthority
              ? "This account has access above your delegation ceiling, so its assignments are read-only."
              : "Effective permissions are the union of every selected role."}
          </Text>
          <View
            style={{
              marginTop: tokens.spacing.md,
              gap: tokens.spacing.xs,
            }}
          >
            {roles.map((role) => {
              const selected = selectedRoleIds.includes(role.id);
              const disabled =
                !canManageTarget || !canAssignRole(role);
              return (
                <Pressable
                  key={role.id}
                  accessibilityLabel={role.name}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected, disabled }}
                  disabled={disabled}
                  onPress={() => toggleRole(role)}
                  style={({ pressed }) => ({
                    minHeight: 52,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing.sm,
                    borderWidth: tokens.borders.thin,
                    borderColor: selected
                      ? colors.controlActive
                      : colors.border,
                    borderRadius: tokens.radii.md,
                    backgroundColor: selected
                      ? colors.brandSoft
                      : pressed
                        ? colors.accent
                        : colors.surface,
                    paddingHorizontal: tokens.spacing.md,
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
                      {role.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        marginTop: 2,
                        color: colors.foregroundMuted,
                        fontSize: 11,
                      }}
                    >
                      {role.permissionSlugs.length} permissions
                    </Text>
                  </View>
                  {role.isSuperAdmin ? (
                    <Badge label="Protected" tone="danger" />
                  ) : role.isDefault ? (
                    <Badge label="Default" tone="success" />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          {error ? (
            <Text
              accessibilityLiveRegion="polite"
              style={{
                marginTop: tokens.spacing.sm,
                color: colors.danger,
                fontSize: 12,
                lineHeight: 17,
              }}
            >
              {error}
            </Text>
          ) : null}
        </View>

        <View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: tokens.spacing.sm,
            }}
          >
            <Text
              style={{
                color: colors.foreground,
                fontSize: 14,
                fontWeight: "700",
              }}
            >
              Effective permissions
            </Text>
            <Badge
              label={`${effectivePermissionSlugs.length} total`}
              tone="brand"
            />
          </View>
          <View
            style={{
              marginTop: tokens.spacing.md,
              gap: tokens.spacing.sm,
            }}
          >
            {groupedPermissions.length === 0 ? (
              <Text
                style={{ color: colors.foregroundMuted, fontSize: 12 }}
              >
                No effective permissions.
              </Text>
            ) : (
              groupedPermissions.map(([module, slugs]) => (
                <View
                  key={module}
                  style={{
                    borderWidth: tokens.borders.thin,
                    borderColor: colors.border,
                    borderRadius: tokens.radii.md,
                    backgroundColor: colors.surfaceMuted,
                    padding: tokens.spacing.sm,
                  }}
                >
                  <Text
                    style={{
                      color: colors.foreground,
                      fontSize: 12,
                      fontWeight: "700",
                    }}
                  >
                    {formatPermissionModule(module)}
                  </Text>
                  <View
                    style={{
                      marginTop: tokens.spacing.xs,
                      flexDirection: "row",
                      flexWrap: "wrap",
                      gap: tokens.spacing.xs,
                    }}
                  >
                    {slugs.map((slug) => (
                      <Badge key={slug} label={slug} tone="neutral" />
                    ))}
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </View>
    </AdministrationModal>
  );
}
