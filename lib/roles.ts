export const ASSIGNABLE_ROLES = [
  "admin",
  "project_handler",
  "leaderboard_handler",
  "events_handler",
  "recruitment_handler",
  "shop_handler",
] as const;

export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export const ALL_ROLES = ["super_admin", ...ASSIGNABLE_ROLES] as const;

export type Role = (typeof ALL_ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  project_handler: "Project Handler",
  leaderboard_handler: "Leaderboard Handler",
  events_handler: "Events Handler",
  recruitment_handler: "Recruitment Handler",
  shop_handler: "Shop Handler",
};

export type AdminModule =
  | "dashboard"
  | "projects"
  | "leaderboard"
  | "events"
  | "recruitment"
  | "shop"
  | "audit"
  | "accounts";

export const ALL_PERMISSIONS = [
  "dashboard.view",
  "recruitment.view",
  "recruitment.review",
  "recruitment.toggle",
  "recruitment.export",
  "projects.view",
  "projects.create",
  "projects.edit",
  "projects.delete",
  "events.view",
  "events.create",
  "events.edit",
  "events.delete",
  "shop.view",
  "shop.manage_categories",
  "shop.create",
  "shop.edit",
  "shop.delete",
  "leaderboard.view",
  "leaderboard.manage_boards",
  "leaderboard.upload_csv",
  "leaderboard.manage_entries",
  "audit.view",
  "accounts.view",
  "accounts.create",
  "accounts.manage_roles",
  "accounts.change_password",
  "accounts.delete",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const SUPER_ADMIN_ONLY_PERMISSIONS: readonly Permission[] = [
  "accounts.view",
  "accounts.create",
  "accounts.manage_roles",
  "accounts.change_password",
  "accounts.delete",
];

export const ASSIGNABLE_PERMISSIONS: readonly Permission[] = ALL_PERMISSIONS.filter(
  (p) => !(SUPER_ADMIN_ONLY_PERMISSIONS as readonly string[]).includes(p)
);

export interface PermissionGroup {
  module: AdminModule;
  title: string;
  superAdminOnly?: boolean;
  items: { id: Permission; label: string }[];
}

export const PERMISSION_GROUPS: readonly PermissionGroup[] = [
  {
    module: "dashboard",
    title: "Dashboard",
    items: [{ id: "dashboard.view", label: "View admin dashboard overview" }],
  },
  {
    module: "recruitment",
    title: "Recruitment",
    items: [
      { id: "recruitment.view", label: "View member applications" },
      { id: "recruitment.review", label: "Accept or reject applicants" },
      { id: "recruitment.toggle", label: "Open or close public recruitment" },
      { id: "recruitment.export", label: "Export applications to Excel (.xlsx)" },
    ],
  },
  {
    module: "projects",
    title: "Projects",
    items: [
      { id: "projects.view", label: "View projects in admin" },
      { id: "projects.create", label: "Add new projects & upload images" },
      { id: "projects.edit", label: "Edit projects, featured slots & showcase" },
      { id: "projects.delete", label: "Delete projects" },
    ],
  },
  {
    module: "events",
    title: "Events & Milestones",
    items: [
      { id: "events.view", label: "View events & timeline milestones" },
      { id: "events.create", label: "Create event years & import defaults" },
      { id: "events.edit", label: "Edit event years & monthly milestones" },
      { id: "events.delete", label: "Delete event years & milestones" },
    ],
  },
  {
    module: "shop",
    title: "Shop Products",
    items: [
      { id: "shop.view", label: "View shop products & categories" },
      { id: "shop.manage_categories", label: "Create & delete shop categories" },
      { id: "shop.create", label: "Add new shop products" },
      { id: "shop.edit", label: "Edit products, stock, sizes & status" },
      { id: "shop.delete", label: "Delete shop products" },
    ],
  },
  {
    module: "leaderboard",
    title: "Leaderboards",
    items: [
      { id: "leaderboard.view", label: "View leaderboards & standings" },
      { id: "leaderboard.manage_boards", label: "Create, activate & delete boards" },
      { id: "leaderboard.upload_csv", label: "Upload & replace rankings via CSV" },
      { id: "leaderboard.manage_entries", label: "Add or remove individual entries" },
    ],
  },
  {
    module: "audit",
    title: "Audit Logs",
    items: [{ id: "audit.view", label: "View user activity & audit logs" }],
  },
  {
    module: "accounts",
    title: "Accounts & Passwords",
    superAdminOnly: true,
    items: [
      { id: "accounts.view", label: "View staff accounts & roles" },
      { id: "accounts.create", label: "Create staff accounts" },
      { id: "accounts.manage_roles", label: "Assign roles, permissions & status" },
      { id: "accounts.change_password", label: "Change account passwords" },
      { id: "accounts.delete", label: "Delete staff accounts" },
    ],
  },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  super_admin: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS.filter(
    (p) => !(SUPER_ADMIN_ONLY_PERMISSIONS as readonly string[]).includes(p)
  ),
  project_handler: [
    "dashboard.view",
    "projects.view",
    "projects.create",
    "projects.edit",
    "projects.delete",
  ],
  leaderboard_handler: [
    "dashboard.view",
    "leaderboard.view",
    "leaderboard.manage_boards",
    "leaderboard.upload_csv",
    "leaderboard.manage_entries",
  ],
  events_handler: [
    "dashboard.view",
    "events.view",
    "events.create",
    "events.edit",
    "events.delete",
  ],
  recruitment_handler: [
    "dashboard.view",
    "recruitment.view",
    "recruitment.review",
    "recruitment.toggle",
    "recruitment.export",
  ],
  shop_handler: [
    "dashboard.view",
    "shop.view",
    "shop.manage_categories",
    "shop.create",
    "shop.edit",
    "shop.delete",
  ],
};

export const MODULE_VIEW_PERMISSION: Record<AdminModule, Permission> = {
  dashboard: "dashboard.view",
  projects: "projects.view",
  leaderboard: "leaderboard.view",
  events: "events.view",
  recruitment: "recruitment.view",
  shop: "shop.view",
  audit: "audit.view",
  accounts: "accounts.view",
};

export const MODULE_ROLES: Record<AdminModule, readonly Role[]> = {
  dashboard: ALL_ROLES,
  projects: ["super_admin", "admin", "project_handler"],
  leaderboard: ["super_admin", "admin", "leaderboard_handler"],
  events: ["super_admin", "admin", "events_handler"],
  recruitment: ["super_admin", "admin", "recruitment_handler"],
  shop: ["super_admin", "admin", "shop_handler"],
  audit: ["super_admin", "admin"],
  accounts: ["super_admin"],
};

export function isAssignableRole(value: unknown): value is AssignableRole {
  return (
    typeof value === "string" &&
    (ASSIGNABLE_ROLES as readonly string[]).includes(value)
  );
}

export function isValidRole(value: unknown): value is Role {
  return typeof value === "string" && (ALL_ROLES as readonly string[]).includes(value);
}

export function isValidPermission(value: unknown): value is Permission {
  return (
    typeof value === "string" &&
    (ALL_PERMISSIONS as readonly string[]).includes(value)
  );
}

/**
 * Resolves effective permissions for a role, enforcing invariants:
 * - super_admin always holds every permission
 * - non-super_admin can never hold accounts.* (account/password management)
 * - if a write permission in a module is granted, its .view permission is included
 */
export function normalizePermissionsForRole(
  role: Role,
  custom?: readonly string[] | null
): Permission[] {
  if (role === "super_admin") return [...ALL_PERMISSIONS];

  const base =
    Array.isArray(custom) && custom.length > 0
      ? custom.filter(isValidPermission)
      : [...DEFAULT_ROLE_PERMISSIONS[role]];

  const set = new Set<Permission>(["dashboard.view"]);
  for (const perm of base) {
    if ((SUPER_ADMIN_ONLY_PERMISSIONS as readonly string[]).includes(perm)) continue;
    set.add(perm);
    const prefix = perm.split(".")[0];
    const viewPerm = `${prefix}.view`;
    if (isValidPermission(viewPerm)) set.add(viewPerm);
  }

  return ALL_PERMISSIONS.filter((p) => set.has(p));
}

export function hasPermission(
  role: Role | null | undefined,
  perm: Permission,
  customPermissions?: readonly string[] | null
): boolean {
  if (!role) return false;
  if (role === "super_admin") return true;
  if ((SUPER_ADMIN_ONLY_PERMISSIONS as readonly string[]).includes(perm)) return false;
  const effective = normalizePermissionsForRole(role, customPermissions);
  return effective.includes(perm);
}

export function canAccessModule(
  role: Role | null | undefined,
  module: AdminModule,
  customPermissions?: readonly string[] | null
): boolean {
  if (!role) return false;
  return hasPermission(role, MODULE_VIEW_PERMISSION[module], customPermissions);
}

export function canManageAccounts(role: Role | null | undefined): boolean {
  return role === "super_admin";
}

export function arePermissionsCustomized(
  role: Role,
  permissions: readonly string[]
): boolean {
  const normalized = normalizePermissionsForRole(role, permissions);
  const defaults = normalizePermissionsForRole(role, null);
  if (normalized.length !== defaults.length) return true;
  return normalized.some((p, i) => p !== defaults[i]);
}

export function requiredModuleForPath(pathname: string): AdminModule | null {
  if (!pathname.startsWith("/admin")) return null;
  if (pathname === "/admin") return "dashboard";
  if (pathname.startsWith("/admin/project")) return "projects";
  if (pathname.startsWith("/admin/leaderboard")) return "leaderboard";
  if (pathname.startsWith("/admin/events")) return "events";
  if (pathname.startsWith("/admin/recruitment")) return "recruitment";
  if (pathname.startsWith("/admin/products")) return "shop";
  if (pathname.startsWith("/admin/audit")) return "audit";
  if (pathname.startsWith("/admin/accounts")) return "accounts";
  return "dashboard";
}
