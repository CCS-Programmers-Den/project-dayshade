import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import {
  canAccessModule,
  hasPermission,
  isValidRole,
  normalizePermissionsForRole,
  type AdminModule,
  type Permission,
  type Role,
} from "@/lib/roles";

export interface StaffSession {
  supabase: SupabaseClient;
  user: User;
  role: Role;
  permissions: Permission[];
  email: string;
}

function isMissingRelationOrColumn(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("admin_profiles")) ||
    Boolean(error.message?.includes("permissions"))
  );
}

export async function resolveUserRoleAndPermissions(
  supabase: SupabaseClient,
  user: User
): Promise<{ role: Role; permissions: Permission[] } | null> {
  const metaRole = user.app_metadata?.role;
  const metaPerms = Array.isArray(user.app_metadata?.permissions)
    ? (user.app_metadata.permissions as string[])
    : null;

  let { data, error } = await supabase
    .from("admin_profiles")
    .select("role, is_active, permissions")
    .eq("user_id", user.id)
    .maybeSingle();

  // Fallback if permissions column was not added yet
  if (error && (error.code === "42703" || error.message?.includes("permissions"))) {
    const retry = await supabase
      .from("admin_profiles")
      .select("role, is_active")
      .eq("user_id", user.id)
      .maybeSingle();
    data = retry.data ? { ...retry.data, permissions: null } : null;
    error = retry.error;
  }

  if (error) {
    if (isMissingRelationOrColumn(error)) {
      const fallbackRole = isValidRole(metaRole) ? metaRole : "super_admin";
      return {
        role: fallbackRole,
        permissions: normalizePermissionsForRole(fallbackRole, metaPerms),
      };
    }
    console.error("Failed to fetch admin_profiles:", error.message);
    if (!isValidRole(metaRole)) return null;
    return {
      role: metaRole,
      permissions: normalizePermissionsForRole(metaRole, metaPerms),
    };
  }

  if (data) {
    if (!data.is_active || !isValidRole(data.role)) return null;
    const rawPerms = Array.isArray(data.permissions) ? data.permissions : metaPerms;
    return {
      role: data.role,
      permissions: normalizePermissionsForRole(data.role, rawPerms),
    };
  }

  if (isValidRole(metaRole)) {
    return {
      role: metaRole,
      permissions: normalizePermissionsForRole(metaRole, metaPerms),
    };
  }

  const { count } = await supabase
    .from("admin_profiles")
    .select("*", { count: "exact", head: true });
  if (count === 0) {
    return {
      role: "super_admin",
      permissions: normalizePermissionsForRole("super_admin", null),
    };
  }

  return null;
}

export async function resolveUserRole(
  supabase: SupabaseClient,
  user: User
): Promise<Role | null> {
  const resolved = await resolveUserRoleAndPermissions(supabase, user);
  return resolved?.role ?? null;
}

export async function getCurrentStaff(): Promise<StaffSession | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const resolved = await resolveUserRoleAndPermissions(supabase, user);
  if (!resolved) return null;

  return {
    supabase,
    user,
    role: resolved.role,
    permissions: resolved.permissions,
    email: user.email ?? "unknown",
  };
}

export async function requireModule(module: AdminModule): Promise<StaffSession> {
  const staff = await getCurrentStaff();
  if (!staff) throw new Error("Unauthorized");
  if (!canAccessModule(staff.role, module, staff.permissions)) {
    throw new Error("Forbidden: insufficient permissions for this section.");
  }
  return staff;
}

export async function requirePermission(perm: Permission): Promise<StaffSession> {
  const staff = await getCurrentStaff();
  if (!staff) throw new Error("Unauthorized");
  if (!hasPermission(staff.role, perm, staff.permissions)) {
    throw new Error(`Forbidden: missing "${perm}" permission.`);
  }
  return staff;
}

export async function requireAdmin(): Promise<SupabaseClient> {
  const staff = await requireModule("dashboard");
  return staff.supabase;
}
