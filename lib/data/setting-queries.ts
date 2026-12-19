"use server";

import { createClient } from "@/utils/supabase/server";
import { getCurrentStaff, requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import type { Permission, Role } from "@/lib/roles";

async function getMyStaffAccess(): Promise<{
  role: Role | null;
  permissions: Permission[];
}> {
  const staff = await getCurrentStaff();
  return { role: staff?.role ?? null, permissions: staff?.permissions ?? [] };
}

async function getMyStaffRole(): Promise<Role | null> {
  const staff = await getCurrentStaff();
  return staff?.role ?? null;
}

async function getRecruitmentStatus(): Promise<{ is_open_recruitment: boolean }> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("settings")
      .select("is_open_recruitment")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      console.error("Error fetching recruitment status:", error);
      return { is_open_recruitment: false };
    }

    return { is_open_recruitment: data?.is_open_recruitment ?? false };
  } catch (error) {
    console.error("Error checking recruitment status:", error);
    return { is_open_recruitment: false };
  }
}

async function updateRecruitmentStatus(isOpen: boolean) {
  const actor = await requirePermission("recruitment.toggle");
  const nextValue = isOpen === true;

  const { error } = await actor.supabase
    .from("settings")
    .update({ is_open_recruitment: nextValue })
    .eq("id", 1);

  if (error) {
    console.error("Error updating recruitment status:", error);
    throw new Error("Failed to update recruitment status");
  }

  await logAudit(actor, {
    action: "recruitment.toggle",
    entityType: "settings",
    entityId: "1",
    details: { is_open_recruitment: nextValue },
  });

  revalidatePath("/admin");
  return { success: true };
}

export { getMyStaffAccess, getMyStaffRole, getRecruitmentStatus, updateRecruitmentStatus };
