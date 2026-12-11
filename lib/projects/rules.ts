import type { SupabaseClient } from "@supabase/supabase-js";

// shortcut: checked with SELECTs, so two admins saving at once can still race; add partial unique indexes in Postgres to make it airtight.

export async function assertFeaturedSlot(
  supabase: SupabaseClient,
  order: number | null,
  excludeId?: string
) {
  let query = supabase
    .from("projects")
    .select("id, featured_order")
    .eq("is_featured", true);
  if (excludeId) query = query.neq("id", excludeId);

  const { data, error } = await query;
  if (error) {
    console.error("Failed to check featured projects:", error.message);
    throw new Error("Failed to check featured projects");
  }

  if (order && data.some((p) => p.featured_order === order)) {
    throw new Error(`Featured order ${order} is already taken by another project`);
  }
  if (data.length >= 3) {
    throw new Error("Maximum of 3 featured projects allowed. Please unfeature another project first.");
  }
}

export async function unsetOtherShowcases(supabase: SupabaseClient, keepId: string) {
  const { error } = await supabase
    .from("projects")
    .update({ is_showcase: false })
    .eq("is_showcase", true)
    .neq("id", keepId);
  if (error) {
    console.error("Failed to update showcase:", error.message);
    throw new Error("Failed to update showcase");
  }
}
