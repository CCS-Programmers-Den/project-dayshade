"use server";

import { requireAdmin } from "@/lib/auth";
import { removeImage } from "@/lib/storage";

export async function deleteProject(id: string) {
  const supabase = await requireAdmin();
  if (typeof id !== "string" || !id.trim()) throw new Error("Invalid project ID");

  const { data: existing, error: fetchError } = await supabase
    .from("projects")
    .select("image_url")
    .eq("id", id)
    .single();

  if (fetchError) {
    console.error("Fetch error:", fetchError.message);
    throw new Error("Project not found");
  }

  const { error: deleteProjectError } = await supabase
    .from("projects")
    .delete()
    .eq("id", id);

  if (deleteProjectError) {
    console.error("Delete project error:", deleteProjectError.message);
    throw new Error("Failed to delete project");
  }

  if (existing?.image_url) await removeImage(supabase, existing.image_url);

  return { success: true, message: "Project deleted" };
}
