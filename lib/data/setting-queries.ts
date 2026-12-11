"use server";

import { createClient } from "@/utils/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { revalidatePath } from "next/cache";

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
  const supabase = await requireAdmin();

  const { error } = await supabase
    .from("settings")
    .update({ is_open_recruitment: isOpen === true })
    .eq("id", 1);

  if (error) {
    console.error("Error updating recruitment status:", error);
    throw new Error("Failed to update recruitment status");
  }

  revalidatePath("/admin");
  return { success: true };
}

export { getRecruitmentStatus, updateRecruitmentStatus };
