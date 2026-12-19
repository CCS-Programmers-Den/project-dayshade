"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import {
  arePermissionsCustomized,
  isValidRole,
  normalizePermissionsForRole,
  type Permission,
  type Role,
} from "@/lib/roles";
import {
  ChangePasswordSchema,
  CreateAccountSchema,
  parsePermissionsField,
  UpdateRoleStatusSchema,
} from "@/lib/validation/account";
import { createAdminClient } from "@/utils/supabase/admin";

export interface AdminAccountRow {
  user_id: string;
  email: string;
  full_name: string | null;
  role: Role;
  permissions: Permission[];
  is_active: boolean;
  created_at: string;
  last_sign_in_at?: string | null;
}

export async function listAdminAccounts(): Promise<{
  accounts: AdminAccountRow[];
  hasServiceKey: boolean;
  currentUserId: string;
}> {
  const staff = await requirePermission("accounts.view");
  const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  let { data: profiles, error } = await staff.supabase
    .from("admin_profiles")
    .select("user_id, email, full_name, role, permissions, is_active, created_at")
    .order("created_at", { ascending: true });

  if (error && (error.code === "42703" || error.message.includes("permissions"))) {
    const retry = await staff.supabase
      .from("admin_profiles")
      .select("user_id, email, full_name, role, is_active, created_at")
      .order("created_at", { ascending: true });
    profiles = (retry.data ?? []).map((p) => ({ ...p, permissions: null }));
    error = retry.error;
  }

  const byId = new Map<string, AdminAccountRow>();
  if (!error && profiles) {
    for (const p of profiles) {
      if (!isValidRole(p.role)) continue;
      const rawPerms = Array.isArray(p.permissions) ? p.permissions : null;
      byId.set(p.user_id, {
        user_id: p.user_id,
        email: p.email,
        full_name: p.full_name,
        role: p.role,
        permissions: normalizePermissionsForRole(p.role, rawPerms),
        is_active: p.is_active,
        created_at: p.created_at,
      });
    }
  }

  if (hasServiceKey) {
    try {
      const adminClient = createAdminClient();
      const { data: usersData } = await adminClient.auth.admin.listUsers({ perPage: 200 });
      for (const u of usersData?.users ?? []) {
        const metaPerms = Array.isArray(u.app_metadata?.permissions)
          ? (u.app_metadata.permissions as string[])
          : null;
        const existing = byId.get(u.id);
        if (existing) {
          existing.last_sign_in_at = u.last_sign_in_at ?? null;
          if (metaPerms && metaPerms.length > 0 && !arePermissionsCustomized(existing.role, existing.permissions)) {
            existing.permissions = normalizePermissionsForRole(existing.role, metaPerms);
          }
        } else if (u.email) {
          const metaRole = u.app_metadata?.role;
          const resolvedRole: Role = isValidRole(metaRole) ? metaRole : "super_admin";
          byId.set(u.id, {
            user_id: u.id,
            email: u.email,
            full_name: (u.user_metadata?.full_name as string | undefined) ?? null,
            role: resolvedRole,
            permissions: normalizePermissionsForRole(resolvedRole, metaPerms),
            is_active: !((u as { banned_until?: string }).banned_until),
            created_at: u.created_at,
            last_sign_in_at: u.last_sign_in_at ?? null,
          });
        }
      }
    } catch (e) {
      console.error("Failed to list auth users:", e);
    }
  }

  if (byId.size === 0) {
    byId.set(staff.user.id, {
      user_id: staff.user.id,
      email: staff.email,
      full_name: (staff.user.user_metadata?.full_name as string | undefined) ?? "Super Admin",
      role: staff.role,
      permissions: staff.permissions,
      is_active: true,
      created_at: staff.user.created_at,
    });
  }

  return {
    accounts: Array.from(byId.values()),
    hasServiceKey,
    currentUserId: staff.user.id,
  };
}

export async function createAdminAccount(
  formData: FormData
): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("accounts.create");
    const parsed = CreateAccountSchema.safeParse({
      fullName: formData.get("fullName"),
      email: formData.get("email"),
      password: formData.get("password"),
      role: formData.get("role"),
      permissions: parsePermissionsField(formData.get("permissions")),
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid account details." };
    }

    const { fullName, email, password, role } = parsed.data;
    const permissions = normalizePermissionsForRole(role, parsed.data.permissions);
    const adminClient = createAdminClient();

    const { data: created, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      app_metadata: { role, permissions },
    });

    if (createError || !created.user) {
      console.error("createUser error:", createError?.message);
      return { error: createError?.message ?? "Failed to create account." };
    }

    let { error: profileError } = await adminClient.from("admin_profiles").upsert({
      user_id: created.user.id,
      email,
      full_name: fullName,
      role,
      permissions,
      is_active: true,
      created_by: actor.user.id,
      updated_at: new Date().toISOString(),
    });

    if (profileError && (profileError.code === "42703" || profileError.message.includes("permissions"))) {
      ({ error: profileError } = await adminClient.from("admin_profiles").upsert({
        user_id: created.user.id,
        email,
        full_name: fullName,
        role,
        is_active: true,
        created_by: actor.user.id,
        updated_at: new Date().toISOString(),
      }));
    }

    if (profileError) {
      console.error("admin_profiles upsert error:", profileError.message);
      await adminClient.auth.admin.deleteUser(created.user.id);
      return { error: "Failed to save account role profile. Did you run the SQL migration?" };
    }

    await logAudit(actor, {
      action: "account.create",
      entityType: "account",
      entityId: created.user.id,
      details: {
        email,
        full_name: fullName,
        role,
        permissions_count: permissions.length,
        customized: arePermissionsCustomized(role, permissions),
      },
    });

    revalidatePath("/admin/accounts");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to create account." };
  }
}

export async function changeAccountPassword(
  formData: FormData
): Promise<{ error?: string }> {
  try {
    // Only Super Admin has the power to change any account's password.
    const actor = await requirePermission("accounts.change_password");
    const parsed = ChangePasswordSchema.safeParse({
      userId: formData.get("userId"),
      newPassword: formData.get("newPassword"),
      confirmPassword: formData.get("confirmPassword"),
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid password input." };
    }

    const { userId, newPassword } = parsed.data;
    const adminClient = createAdminClient();

    const { data: updated, error } = await adminClient.auth.admin.updateUserById(userId, {
      password: newPassword,
    });

    if (error) {
      console.error("updateUserById password error:", error.message);
      return { error: "Failed to update password." };
    }

    await logAudit(actor, {
      action: "account.password_change",
      entityType: "account",
      entityId: userId,
      details: { target_email: updated.user?.email ?? userId },
    });

    revalidatePath("/admin/accounts");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to change password." };
  }
}

export async function updateAccountRoleAndStatus(
  formData: FormData
): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("accounts.manage_roles");
    const parsed = UpdateRoleStatusSchema.safeParse({
      userId: formData.get("userId"),
      role: formData.get("role"),
      isActive: formData.get("isActive") === "true",
      permissions: parsePermissionsField(formData.get("permissions")),
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid role update." };
    }

    const { userId, role, isActive } = parsed.data;
    if (userId === actor.user.id) {
      return { error: "You cannot modify your own Super Admin role or status." };
    }

    const { data: targetProfile } = await actor.supabase
      .from("admin_profiles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    if (targetProfile?.role === "super_admin") {
      return { error: "Super Admin accounts cannot be reassigned." };
    }

    const permissions = normalizePermissionsForRole(role, parsed.data.permissions);
    const adminClient = createAdminClient();

    const { data: authUpdated, error: authError } = await adminClient.auth.admin.updateUserById(
      userId,
      {
        app_metadata: { role, permissions },
        ban_duration: isActive ? "none" : "876000h",
      }
    );

    if (authError) {
      console.error("updateUserById role error:", authError.message);
      return { error: "Failed to update account in Supabase Auth." };
    }

    const baseRow = {
      user_id: userId,
      email: authUpdated.user?.email ?? "unknown",
      full_name: (authUpdated.user?.user_metadata?.full_name as string | undefined) ?? null,
      role,
      is_active: isActive,
      updated_at: new Date().toISOString(),
    };

    let { error: dbError } = await adminClient
      .from("admin_profiles")
      .upsert({ ...baseRow, permissions });

    if (dbError && (dbError.code === "42703" || dbError.message.includes("permissions"))) {
      ({ error: dbError } = await adminClient.from("admin_profiles").upsert(baseRow));
    }

    if (dbError) {
      console.error("admin_profiles role update error:", dbError.message);
      return { error: "Failed to update role in admin_profiles." };
    }

    await logAudit(actor, {
      action: "account.role_update",
      entityType: "account",
      entityId: userId,
      details: {
        target_email: authUpdated.user?.email ?? userId,
        role,
        is_active: isActive,
        permissions_count: permissions.length,
        customized: arePermissionsCustomized(role, permissions),
      },
    });

    revalidatePath("/admin/accounts");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to update account." };
  }
}

export async function deleteAdminAccount(
  userId: string
): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("accounts.delete");
    if (!userId || typeof userId !== "string") {
      return { error: "Invalid account ID." };
    }
    if (userId === actor.user.id) {
      return { error: "You cannot delete your own Super Admin account." };
    }

    const { data: target } = await actor.supabase
      .from("admin_profiles")
      .select("email, role")
      .eq("user_id", userId)
      .maybeSingle();

    if (target?.role === "super_admin") {
      return { error: "Super Admin accounts cannot be deleted." };
    }

    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const adminClient = createAdminClient();
      const { error: authErr } = await adminClient.auth.admin.deleteUser(userId);
      if (authErr) {
        console.error("deleteUser auth error:", authErr.message);
        return { error: "Failed to delete user from Supabase Auth." };
      }
    }

    const { error: dbErr } = await actor.supabase
      .from("admin_profiles")
      .delete()
      .eq("user_id", userId);

    if (dbErr) {
      console.error("admin_profiles delete error:", dbErr.message);
      return { error: "Failed to remove account profile." };
    }

    await logAudit(actor, {
      action: "account.delete",
      entityType: "account",
      entityId: userId,
      details: { target_email: target?.email ?? userId, role: target?.role },
    });

    revalidatePath("/admin/accounts");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to remove account." };
  }
}
