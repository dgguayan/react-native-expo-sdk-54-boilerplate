import { supabase } from "@/lib/supabase";

export interface ManagedRole {
  createdAt: string;
  description: string | null;
  id: number;
  isDefault: boolean;
  isDefaultEligible: boolean;
  isSuperAdmin: boolean;
  isSystem: boolean;
  name: string;
  permissionSlugs: string[];
  priority: number;
  slug: string;
  updatedAt: string;
  userCount: number;
}

export interface ManagedPermission {
  action: string;
  createdAt: string;
  description: string | null;
  id: number;
  isSystem: boolean;
  module: string;
  name: string;
  roleCount: number;
  slug: string;
  sortOrder: number;
  updatedAt: string;
}

export interface ManagedUserRole {
  id: number;
  isSuperAdmin: boolean;
  name: string;
  slug: string;
}

export interface ManagedUser {
  createdAt: string;
  displayName: string;
  email: string | null;
  emailConfirmed: boolean;
  id: string;
  lastSignInAt: string | null;
  permissionSlugs: string[];
  roles: ManagedUserRole[];
}

export interface ManagedUserPage {
  items: ManagedUser[];
  total: number;
}

export interface AuthorizationMutationResult {
  error: string | null;
}

export interface AuthorizationQueryResult<T> {
  data: T;
  error: string | null;
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringValue(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function booleanValue(value: unknown): boolean {
  return value === true;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string");
}

function parseRole(value: unknown): ManagedRole | null {
  if (!isRecord(value)) return null;

  const id = numberValue(value.id);
  const slug = stringValue(value.slug);
  const name = stringValue(value.name);
  if (!id || !slug || !name) return null;

  return {
    createdAt: stringValue(value.createdAt),
    description: nullableString(value.description),
    id,
    isDefault: booleanValue(value.isDefault),
    isDefaultEligible: booleanValue(value.isDefaultEligible),
    isSuperAdmin: booleanValue(value.isSuperAdmin),
    isSystem: booleanValue(value.isSystem),
    name,
    permissionSlugs: stringList(value.permissionSlugs),
    priority: numberValue(value.priority),
    slug,
    updatedAt: stringValue(value.updatedAt),
    userCount: numberValue(value.userCount),
  };
}

function parsePermission(value: unknown): ManagedPermission | null {
  if (!isRecord(value)) return null;

  const id = numberValue(value.id);
  const slug = stringValue(value.slug);
  const name = stringValue(value.name);
  const module = stringValue(value.module);
  const action = stringValue(value.action);
  if (!id || !slug || !name || !module || !action) return null;

  return {
    action,
    createdAt: stringValue(value.createdAt),
    description: nullableString(value.description),
    id,
    isSystem: booleanValue(value.isSystem),
    module,
    name,
    roleCount: numberValue(value.roleCount),
    slug,
    sortOrder: numberValue(value.sortOrder),
    updatedAt: stringValue(value.updatedAt),
  };
}

function parseUserRole(value: unknown): ManagedUserRole | null {
  if (!isRecord(value)) return null;

  const id = numberValue(value.id);
  const slug = stringValue(value.slug);
  const name = stringValue(value.name);
  if (!id || !slug || !name) return null;

  return {
    id,
    isSuperAdmin: booleanValue(value.isSuperAdmin),
    name,
    slug,
  };
}

function parseUser(value: unknown): ManagedUser | null {
  if (!isRecord(value)) return null;

  const id = stringValue(value.id);
  if (!id) return null;

  return {
    createdAt: stringValue(value.createdAt),
    displayName: stringValue(value.displayName, "Workspace member"),
    email: nullableString(value.email),
    emailConfirmed: booleanValue(value.emailConfirmed),
    id,
    lastSignInAt: nullableString(value.lastSignInAt),
    permissionSlugs: stringList(value.permissionSlugs),
    roles: Array.isArray(value.roles)
      ? value.roles
          .map(parseUserRole)
          .filter((role): role is ManagedUserRole => Boolean(role))
      : [],
  };
}

function formatAuthorizationError(
  error: {
    code?: string;
    details?: string | null;
    hint?: string | null;
    message?: string;
  },
  operation: string,
): string {
  if (__DEV__) {
    console.info("[authorization-admin] Request failed.", {
      code: error.code,
      details: error.details,
      hint: error.hint,
      message: error.message,
      operation,
    });
  }

  if (error.code === "PGRST202" || error.code === "42883") {
    return "Roles and permissions management is not deployed in Supabase yet.";
  }

  if (error.code === "42501") {
    return error.message?.replace(/^Forbidden:\s*/i, "") ??
      "You do not have permission to perform this action.";
  }

  if (
    error.code === "23503" ||
    error.code === "23505" ||
    error.code === "23514" ||
    error.code === "22023" ||
    error.code === "P0001" ||
    error.code === "P0002"
  ) {
    return error.message ?? "The requested change violates an access safeguard.";
  }

  return "The authorization service could not complete this request.";
}

async function runRpc<T>(
  operation: string,
  args?: Record<string, unknown>,
): Promise<AuthorizationQueryResult<T | null>> {
  try {
    const { data, error } = await supabase.rpc(operation, args);
    if (error) {
      return {
        data: null,
        error: formatAuthorizationError(error, operation),
      };
    }
    return { data: data as T, error: null };
  } catch (error: unknown) {
    if (__DEV__) {
      console.info("[authorization-admin] Network request failed.", {
        message: error instanceof Error ? error.message : String(error),
        operation,
      });
    }
    return {
      data: null,
      error: "The authorization service is currently unreachable.",
    };
  }
}

async function runMutation(
  operation: string,
  args?: Record<string, unknown>,
): Promise<AuthorizationMutationResult> {
  const result = await runRpc<unknown>(operation, args);
  return { error: result.error };
}

export async function fetchManagedRoles(): Promise<
  AuthorizationQueryResult<ManagedRole[]>
> {
  const result = await runRpc<unknown[]>("list_roles_for_administration");
  if (result.error || !Array.isArray(result.data)) {
    return { data: [], error: result.error ?? "The role list is invalid." };
  }

  return {
    data: result.data
      .map(parseRole)
      .filter((role): role is ManagedRole => Boolean(role)),
    error: null,
  };
}

export async function fetchManagedPermissions(): Promise<
  AuthorizationQueryResult<ManagedPermission[]>
> {
  const result = await runRpc<unknown[]>(
    "list_permissions_for_administration",
  );
  if (result.error || !Array.isArray(result.data)) {
    return {
      data: [],
      error: result.error ?? "The permission list is invalid.",
    };
  }

  return {
    data: result.data
      .map(parsePermission)
      .filter((permission): permission is ManagedPermission =>
        Boolean(permission),
      ),
    error: null,
  };
}

export async function fetchManagedUsers({
  offset = 0,
  pageSize = 25,
  roleSlug,
  search = "",
}: {
  offset?: number;
  pageSize?: number;
  roleSlug?: string;
  search?: string;
} = {}): Promise<AuthorizationQueryResult<ManagedUserPage>> {
  const result = await runRpc<unknown>("list_users_for_administration", {
    page_offset: offset,
    page_size: pageSize,
    role_slug_filter: roleSlug || null,
    search_query: search || null,
  });

  if (result.error || !isRecord(result.data)) {
    return {
      data: { items: [], total: 0 },
      error: result.error ?? "The user list is invalid.",
    };
  }

  return {
    data: {
      items: Array.isArray(result.data.items)
        ? result.data.items
            .map(parseUser)
            .filter((user): user is ManagedUser => Boolean(user))
        : [],
      total: numberValue(result.data.total),
    },
    error: null,
  };
}

export function createManagedRole(input: {
  description: string;
  name: string;
  permissionSlugs: readonly string[];
}): Promise<AuthorizationMutationResult> {
  return runMutation("create_authorization_role", {
    permission_slugs: [...input.permissionSlugs],
    role_description: input.description || null,
    role_name: input.name,
  });
}

export function updateManagedRole(input: {
  description: string;
  id: number;
  name: string;
}): Promise<AuthorizationMutationResult> {
  return runMutation("update_authorization_role", {
    role_description: input.description || null,
    role_name: input.name,
    target_role_id: input.id,
  });
}

export function replaceManagedRolePermissions(
  roleId: number,
  permissionSlugs: readonly string[],
): Promise<AuthorizationMutationResult> {
  return runMutation("replace_authorization_role_permissions", {
    permission_slugs: [...permissionSlugs],
    target_role_id: roleId,
  });
}

export function updateManagedRoleAccess(input: {
  description: string;
  id: number;
  name: string;
  permissionSlugs: readonly string[];
}): Promise<AuthorizationMutationResult> {
  return runMutation("update_authorization_role_access", {
    permission_slugs: [...input.permissionSlugs],
    role_description: input.description || null,
    role_name: input.name,
    target_role_id: input.id,
  });
}

export function cloneManagedRole(
  sourceRoleId: number,
  name: string,
): Promise<AuthorizationMutationResult> {
  return runMutation("clone_authorization_role", {
    cloned_role_name: name,
    source_role_id: sourceRoleId,
  });
}

export function deleteManagedRole(
  roleId: number,
): Promise<AuthorizationMutationResult> {
  return runMutation("delete_authorization_role", {
    target_role_id: roleId,
  });
}

export function setDefaultManagedRole(
  roleId: number,
): Promise<AuthorizationMutationResult> {
  return runMutation("set_default_authorization_role", {
    target_role_id: roleId,
  });
}

export function replaceManagedUserRoles(
  userId: string,
  roleIds: readonly number[],
): Promise<AuthorizationMutationResult> {
  return runMutation("replace_user_authorization_roles", {
    role_ids: [...roleIds],
    target_user_id: userId,
  });
}

export function createManagedPermission(input: {
  description: string;
  name: string;
  slug: string;
  sortOrder?: number;
}): Promise<AuthorizationMutationResult> {
  return runMutation("create_authorization_permission", {
    display_name: input.name,
    permission_description: input.description || null,
    permission_slug: input.slug,
    permission_sort_order: input.sortOrder ?? 100,
  });
}

export function updateManagedPermission(input: {
  description: string;
  id: number;
  name: string;
  sortOrder?: number;
}): Promise<AuthorizationMutationResult> {
  return runMutation("update_authorization_permission", {
    display_name: input.name,
    permission_description: input.description || null,
    permission_sort_order: input.sortOrder ?? 100,
    target_permission_id: input.id,
  });
}

export function deleteManagedPermission(
  permissionId: number,
): Promise<AuthorizationMutationResult> {
  return runMutation("delete_authorization_permission", {
    target_permission_id: permissionId,
  });
}
