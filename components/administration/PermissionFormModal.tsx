import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { AdministrationModal } from "@/components/administration/AdministrationModal";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import {
  createManagedPermission,
  type ManagedPermission,
  updateManagedPermission,
} from "@/lib/authorization-admin";
import { useAppTheme } from "@/providers/ThemeProvider";

interface PermissionFormModalProps {
  onClose: () => void;
  onSaved: () => void;
  permission: ManagedPermission | null;
  visible: boolean;
}

export function PermissionFormModal({
  onClose,
  onSaved,
  permission,
  visible,
}: PermissionFormModalProps) {
  const { colors, tokens } = useAppTheme();
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState("100");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setSlug(permission?.slug ?? "");
    setName(permission?.name ?? "");
    setDescription(permission?.description ?? "");
    setSortOrder(String(permission?.sortOrder ?? 100));
    setSaving(false);
    setError(null);
  }, [permission, visible]);

  const save = async () => {
    const normalizedSlug = slug.trim().toLowerCase();
    const normalizedName = name.trim();
    if (!/^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/.test(normalizedSlug)) {
      setError("Use a resource.action slug such as suppliers.view.");
      return;
    }
    if (normalizedName.length < 2) {
      setError("Enter a display name with at least 2 characters.");
      return;
    }

    setSaving(true);
    setError(null);
    const parsedSortOrder = Number.parseInt(sortOrder, 10);
    const result = permission
      ? await updateManagedPermission({
          description,
          id: permission.id,
          name: normalizedName,
          sortOrder: Number.isFinite(parsedSortOrder) ? parsedSortOrder : 100,
        })
      : await createManagedPermission({
          description,
          name: normalizedName,
          slug: normalizedSlug,
          sortOrder: Number.isFinite(parsedSortOrder) ? parsedSortOrder : 100,
        });
    setSaving(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    onSaved();
    onClose();
  };

  return (
    <AdministrationModal
      description="Registered permissions appear automatically in every role editor."
      footer={
        <>
          <Button onPress={onClose} title="Cancel" variant="ghost" />
          <Button
            icon={permission ? "checkmark-outline" : "add-outline"}
            loading={saving}
            onPress={() => void save()}
            title={permission ? "Save permission" : "Register permission"}
          />
        </>
      }
      onClose={onClose}
      title={permission ? "Edit permission" : "Register permission"}
      visible={visible}
      width={620}
    >
      <View style={{ gap: tokens.spacing.md }}>
        <Input
          autoCapitalize="none"
          autoCorrect={false}
          editable={!permission && !saving}
          label="Permission slug"
          onChangeText={(value) => {
            setSlug(value);
            if (error) setError(null);
          }}
          placeholder="resource.action"
          value={slug}
        />
        <Input
          autoCapitalize="sentences"
          editable={!saving}
          label="Display name"
          onChangeText={(value) => {
            setName(value);
            if (error) setError(null);
          }}
          placeholder="View suppliers"
          value={name}
        />
        <Input
          editable={!saving}
          label="Description"
          multiline
          numberOfLines={3}
          onChangeText={setDescription}
          placeholder="Explain what this permission authorizes."
          style={{ minHeight: 72, textAlignVertical: "top" }}
          value={description}
        />
        <Input
          editable={!saving}
          keyboardType="number-pad"
          label="Sort order"
          onChangeText={setSortOrder}
          value={sortOrder}
        />
        {error ? (
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: colors.danger,
              fontSize: 12,
              lineHeight: 17,
            }}
          >
            {error}
          </Text>
        ) : null}
      </View>
    </AdministrationModal>
  );
}
