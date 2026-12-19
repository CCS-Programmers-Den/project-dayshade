"use server";

import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { uploadImage, removeImage, isAllowedStorageUrl } from "@/lib/storage";
import { parseProjectForm } from "@/lib/validation/project";
import { assertFeaturedSlot, unsetOtherShowcases } from "@/lib/projects/rules";

export async function updateProject(id: string, formData: FormData) {
  const actor = await requirePermission("projects.edit");
  const { supabase } = actor;
  if (typeof id !== "string" || !id.trim()) throw new Error("Invalid project ID");
  const project = parseProjectForm(formData);

  const { data: existing, error: fetchError } = await supabase
    .from("projects")
    .select("image_url")
    .eq("id", id)
    .single();

  if (fetchError) {
    console.error("Error fetching existing project:", fetchError.message);
    throw new Error("Project not found");
  }

  if (project.is_featured) {
    await assertFeaturedSlot(supabase, project.featured_order, id);
  }

  const keptUrl = formData.get("ImageURL");
  if (typeof keptUrl === "string" && keptUrl && !isAllowedStorageUrl(keptUrl)) {
    throw new Error("Invalid image URL");
  }

  const newImageUrl = await uploadImage(supabase, formData.get("Image"), "projects");
  const image_url = newImageUrl ?? (typeof keptUrl === "string" && keptUrl ? keptUrl : null);

  const { data: updated, error } = await supabase
    .from("projects")
    .update({ ...project, image_url })
    .eq("id", id)
    .select();

  if (error) {
    console.error("Error updating project:", error.message);
    if (newImageUrl) await removeImage(supabase, newImageUrl);
    throw new Error("Failed to update project");
  }

  if (newImageUrl && existing?.image_url) {
    await removeImage(supabase, existing.image_url);
  }

  if (project.is_showcase) {
    await unsetOtherShowcases(supabase, id);
  }

  await logAudit(actor, {
    action: "project.update",
    entityType: "project",
    entityId: id,
    details: { title: project.title, is_featured: project.is_featured, is_showcase: project.is_showcase },
  });

  return updated;
}
