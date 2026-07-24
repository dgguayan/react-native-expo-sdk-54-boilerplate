import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";

import { PERMISSIONS, type Permission } from "@/constants/authorization";

export type AppRouteName =
  | "dashboard"
  | "projects"
  | "teams"
  | "administration/users"
  | "administration/roles"
  | "administration/permissions"
  | "profile"
  | "settings";

export interface NavigationItem {
  description: string;
  href:
    | "/(protected)/dashboard"
    | "/(protected)/projects"
    | "/(protected)/teams"
    | "/(protected)/administration/users"
    | "/(protected)/administration/roles"
    | "/(protected)/administration/permissions"
    | "/(protected)/profile"
    | "/(protected)/settings";
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  name: AppRouteName;
  requiredPermission?: Permission;
}

export interface NavigationSection {
  items: readonly NavigationItem[];
  label: string;
}

export const workspaceNavigation = [
  {
    name: "dashboard",
    label: "Dashboard",
    description: "Workspace overview",
    href: "/(protected)/dashboard",
    icon: "grid-outline",
    requiredPermission: PERMISSIONS.viewDashboard,
  },
  {
    name: "projects",
    label: "Projects",
    description: "Plans and delivery",
    href: "/(protected)/projects",
    icon: "folder-open-outline",
    requiredPermission: PERMISSIONS.viewProjects,
  },
  {
    name: "teams",
    label: "Teams",
    description: "People and access",
    href: "/(protected)/teams",
    icon: "people-outline",
    requiredPermission: PERMISSIONS.viewTeams,
  },
] as const satisfies readonly NavigationItem[];

export const administrationNavigation = [
  {
    name: "administration/users",
    label: "Users",
    description: "Accounts and role assignments",
    href: "/(protected)/administration/users",
    icon: "people-circle-outline",
    requiredPermission: PERMISSIONS.viewUsers,
  },
  {
    name: "administration/roles",
    label: "Roles",
    description: "Roles and access policies",
    href: "/(protected)/administration/roles",
    icon: "shield-checkmark-outline",
    requiredPermission: PERMISSIONS.viewRoles,
  },
  {
    name: "administration/permissions",
    label: "Permissions",
    description: "Permission catalog",
    href: "/(protected)/administration/permissions",
    icon: "key-outline",
    requiredPermission: PERMISSIONS.viewPermissions,
  },
] as const satisfies readonly NavigationItem[];

export const navigationSections = [
  { label: "Workspace", items: workspaceNavigation },
  { label: "Administration", items: administrationNavigation },
] as const satisfies readonly NavigationSection[];

export const settingsNavigation = {
  name: "settings",
  label: "Settings",
  description: "Appearance and preferences",
  href: "/(protected)/settings",
  icon: "settings-outline",
  requiredPermission: PERMISSIONS.viewSettings,
} as const satisfies NavigationItem;

export const profileNavigation = {
  name: "profile",
  label: "Profile",
  description: "Personal details",
  href: "/(protected)/profile",
  icon: "person-outline",
  requiredPermission: PERMISSIONS.viewProfile,
} as const satisfies NavigationItem;

export const accountNavigation = [
  profileNavigation,
  settingsNavigation,
] as const;

export const allNavigation = [
  ...workspaceNavigation,
  ...administrationNavigation,
  ...accountNavigation,
] as const;

export function getNavigationItem(
  routeName: string,
): NavigationItem | undefined {
  return allNavigation.find((item) => item.name === routeName);
}
