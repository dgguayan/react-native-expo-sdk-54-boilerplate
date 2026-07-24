import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { AdministrationModal } from "@/components/administration/AdministrationModal";
import { PermissionEditor } from "@/components/administration/PermissionEditor";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { PERMISSIONS, SYSTEM_ROLES } from "@/constants/authorization";
import {
  cloneManagedRole,
  createManagedRole,
  type ManagedPermission,
  type ManagedRole,
  updateManagedRole,
  updateManagedRoleAccess,
} from "@/lib/authorization-admin";
import { useAuth } from "@/providers/AuthProvider";
import { useAppTheme } from "@/providers/ThemeProvider";

export type RoleEditorMode = "clone" | "create" | "edit";

interface RoleEditorModalProps {
  mode: RoleEditorMode;
  onClose: () => void;
  onSaved: () => void;
  permissions: readonly ManagedPermission[];
  role: ManagedRole | null;
  visible: boolean;
}

export function RoleEditorModal({
  mode,
  onClose,
  onSaved,
  permissions,
  role,
  visible,
}: RoleEditorModalProps) {
  const { colors, tokens } = useAppTheme();
  const { can, hasRole } = useAuth();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canAssignPermissions = can(PERMISSIONS.assignRolePermissions);
  const isSuperAdmin = hasRole(SYSTEM_ROLES.superAdmin);
  const roleExceedsAuthority =
    !isSuperAdmin &&
    Boolean(
      role?.isSuperAdmin ||
        role?.permissionSlugs.some((permission) => !can(permission)),
    );
  const canEditRoleIdentity = mode === "create" || !roleExceedsAuthority;
  const permissionsLocked =
    mode === "clone" ||
    role?.isSuperAdmin ||
    !canAssignPermissions ||
    roleExceedsAuthority;
  const visiblePermissions = isSuperAdmin
    ? permissions
    : permissions.filter(
        (permission) =>
          can(permission.slug) ||
          role?.permissionSlugs.includes(permission.slug),
      );

  useEffect(() => {
    if (!visible) return;
    setName(
      mode === "clone" && role
        ? `${role.name} Copy`
        : mode === "edit" && role
          ? role.name
          : "",
    );
    setDescription(role?.description ?? "");
    setSelectedSlugs(role?.permissionSlugs ?? []);
    setError(null);
    setSaving(false);
  }, [mode, role, visible]);

  const save = async () => {
    const normalizedName = name.trim();
    if (normalizedName.length < 2) {
      setError("Enter a role name with at least 2 characters.");
      return;
    }

    setSaving(true);
    setError(null);

    const result =
      mode === "create"
        ? await createManagedRole({
            description,
            name: normalizedName,
            permissionSlugs: canAssignPermissions ? selectedSlugs : [],
          })
        : mode === "clone" && role
          ? await cloneManagedRole(role.id, normalizedName)
          : role && canAssignPermissions && !role.isSuperAdmin
            ? await updateManagedRoleAccess({
                description,
                id: role.id,
                name: normalizedName,
                permissionSlugs: selectedSlugs,
              })
            : role
              ? await updateManagedRole({
                  description,
                  id: role.id,
                  name: normalizedName,
                })
              : { error: "The selected role is unavailable." };

    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }

    onSaved();
    onClose();
  };

  const title =
    mode === "create"
      ? "Create role"
      : mode === "clone"
        ? "Clone role"
        : "Edit role";

  return (
    <AdministrationModal
      description={
        mode === "clone"
          ? "Create an independent role with the source role's current permissions."
          : "Role access is driven by reusable permissions and updates immediately."
      }
      footer={
        <>
          <Button
            disabled={saving}
            onPress={onClose}
            title="Cancel"
            variant="ghost"
          />
          <Button
            disabled={!canEditRoleIdentity}
            icon={mode === "create" ? "add-outline" : "checkmark-outline"}
            loading={saving}
            onPress={() => void save()}
            title={
              mode === "create"
                ? "Create role"
                : mode === "clone"
                  ? "Clone role"
                  : "Save changes"
            }
          />
        </>
      }
      onClose={onClose}
      title={title}
      visible={visible}
      width={860}
    >
      <View style={{ gap: tokens.spacing.lg }}>
        <Input
          autoCapitalize="words"
          editable={canEditRoleIdentity && !saving}
          error={error ?? undefined}
          label="Role name"
          onChangeText={(value) => {
            setName(value);
            if (error) setError(null);
          }}
          placeholder="e.g. Inventory Supervisor"
          value={name}
        />
        <Input
          editable={mode !== "clone" && canEditRoleIdentity && !saving}
          label="Description"
          multiline
          numberOfLines={3}
          onChangeText={setDescription}
          placeholder="Describe the responsibility and scope of this role."
          style={{ minHeight: 76, textAlignVertical: "top" }}
          value={description}
        />

        <View>
          <Text
            style={{
              color: colors.foreground,
              fontSize: 14,
              fontWeight: "700",
            }}
          >
            Permissions
          </Text>
          <Text
            style={{
              marginTop: 3,
              marginBottom: tokens.spacing.md,
              color: colors.foregroundMuted,
              fontSize: 12,
              lineHeight: 18,
            }}
          >
            {role?.isSuperAdmin
              ? "Super Admin automatically receives every registered permission."
              : mode === "clone"
                ? "Permissions are copied atomically from the source role."
                : canAssignPermissions
                  ? "Search, expand modules, and enable the exact capabilities this role needs."
                  : "You can edit role details, but assigning permissions requires additional access."}
          </Text>
          <PermissionEditor
            disabled={permissionsLocked || saving}
            onChange={setSelectedSlugs}
            permissions={visiblePermissions}
            selectedSlugs={selectedSlugs}
          />
        </View>
      </View>
    </AdministrationModal>
  );
}
