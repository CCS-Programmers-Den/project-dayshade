"use server";

import { getCurrentStaff, requirePermission } from "@/lib/auth";
import { canAccessModule } from "@/lib/roles";

export async function getMembers() {
  const { supabase } = await requirePermission("recruitment.view");

  const { data, error } = await supabase
    .from("members")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to fetch members:", error);
    throw new Error("Failed to fetch members");
  }

  return data;
}

export async function getMembersStats() {
  const staff = await getCurrentStaff();
  if (!staff || !canAccessModule(staff.role, "recruitment", staff.permissions)) {
    return {
      totalMembers: 0,
      pendingCount: 0,
      lastApplicationDate: null,
    };
  }
  const { supabase } = staff;

  const [
    { count: totalMembers, error: countError },
    { count: pendingCount, error: pendingError },
    { data: lastApp, error: lastAppError },
  ] = await Promise.all([
    supabase
      .from("members")
      .select("*", { count: "exact", head: true })
      .eq("status", "accepted"),
    supabase
      .from("members")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("members")
      .select("created_at")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (countError || pendingError || lastAppError) {
    console.error("Error fetching members stats:", { countError, pendingError, lastAppError });
    return {
      totalMembers: 0,
      pendingCount: 0,
      lastApplicationDate: null,
    };
  }

  return {
    totalMembers: totalMembers || 0,
    pendingCount: pendingCount || 0,
    lastApplicationDate: lastApp?.created_at || null,
  };
}
