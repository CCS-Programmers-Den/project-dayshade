"use server";

import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export async function updateMemberStatus(
  memberId: string,
  status: "pending" | "accepted" | "rejected"
) {
  const actor = await requirePermission("recruitment.review");
  const { supabase } = actor;
  if (typeof memberId !== "string" || !memberId.trim()) {
    throw new Error("Invalid member ID");
  }
  if (!["pending", "accepted", "rejected"].includes(status)) {
    throw new Error("Invalid status");
  }

  const { error } = await supabase
    .from("members")
    .update({ status })
    .eq("id", memberId);

  if (error) {
    console.error("Failed to update member status:", error);
    throw new Error("Failed to update member status");
  }

  await logAudit(actor, {
    action: "recruitment.status_update",
    entityType: "member",
    entityId: memberId,
    details: { status },
  });

  revalidatePath("/admin/recruitment");
  return { success: true };
}
