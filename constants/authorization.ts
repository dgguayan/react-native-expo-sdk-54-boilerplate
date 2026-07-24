export const SYSTEM_ROLES = {
  superAdmin: "super_admin",
  admin: "admin",
  manager: "manager",
  staff: "staff",
  user: "user",
} as const;

export type SystemRole = (typeof SYSTEM_ROLES)[keyof typeof SYSTEM_ROLES];

export const PERMISSIONS = {
  viewDashboard: "dashboard.view",
  viewProfile: "profile.view",
  editProfile: "profile.edit",
  viewProjects: "projects.view",
  createProjects: "projects.create",
  editProjects: "projects.edit",
  deleteProjects: "projects.delete",
  viewTeams: "teams.view",
  createTeams: "teams.create",
  editTeams: "teams.edit",
  deleteTeams: "teams.delete",
  viewUsers: "users.view",
  createUsers: "users.create",
  editUsers: "users.edit",
  deleteUsers: "users.delete",
  assignUserRoles: "users.roles_assign",
  viewRoles: "roles.view",
  createRoles: "roles.create",
  editRoles: "roles.edit",
  deleteRoles: "roles.delete",
  assignRolePermissions: "roles.permissions_assign",
  viewPermissions: "permissions.view",
  createPermissions: "permissions.create",
  editPermissions: "permissions.edit",
  deletePermissions: "permissions.delete",
  viewSettings: "settings.view",
  editSettings: "settings.edit",
  viewInventory: "inventory.view",
  createInventory: "inventory.create",
  editInventory: "inventory.edit",
  deleteInventory: "inventory.delete",
  viewProducts: "products.view",
  createProducts: "products.create",
  editProducts: "products.edit",
  deleteProducts: "products.delete",
  viewReports: "reports.view",
  exportReports: "reports.export",
  viewSales: "sales.view",
  createSales: "sales.create",
  refundSales: "sales.refund",
  viewTheme: "theme.view",
  editTheme: "theme.edit",
  viewAudit: "audit.view",
  viewAnalytics: "analytics.view",
  exportData: "data.export",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface AuthorizationSnapshot {
  permissions: readonly string[];
  primaryRole: string | null;
  roles: readonly string[];
}

export const EMPTY_AUTHORIZATION: AuthorizationSnapshot = {
  permissions: [],
  primaryRole: null,
  roles: [],
};
