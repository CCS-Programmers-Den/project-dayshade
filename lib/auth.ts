import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  canAccessModule,
  hasPermission,
  isValidRole,
  normalizePermissionsForRole,
  type AdminModule,
  type Permission,
  type Role,
} from "./roles.ts";

export interface StaffSession {
  supabase: SupabaseClient;
  user: User;
  role: Role;
  permissions: Permission[];
  email: string;
}

export async function resolveUserRoleAndPermissions(
  supabase: SupabaseClient,
  user: User
): Promise<{ role: Role; permissions: Permission[] } | null> {
  let { data, error } = await supabase
    .from("admin_profiles")
    .select("role, is_active, permissions")
    .eq("user_id", user.id)
    .maybeSingle();

  // Fallback if permissions column was not added yet
  if (error && error.code === "42703") {
    const retry = await supabase
      .from("admin_profiles")
      .select("role, is_active")
      .eq("user_id", user.id)
      .maybeSingle();
    data = retry.data ? { ...retry.data, permissions: null } : null;
    error = retry.error;
  }

  if (error) {
    console.error("Failed to fetch admin_profiles:", error.message);
    return null;
  }

  if (!data || !data.is_active || !isValidRole(data.role)) {
    return null;
  }

  const rawPerms = Array.isArray(data.permissions) ? data.permissions : null;
  return {
    role: data.role,
    permissions: normalizePermissionsForRole(data.role, rawPerms),
  };
}

export async function resolveUserRole(
  supabase: SupabaseClient,
  user: User
): Promise<Role | null> {
  const resolved = await resolveUserRoleAndPermissions(supabase, user);
  return resolved?.role ?? null;
}

export async function getCurrentStaff(): Promise<StaffSession | null> {
  const { createClient } = await import("@/utils/supabase/server");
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
