"use server";

import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { uploadImage, removeImage } from "@/lib/storage";
import { parseProjectForm } from "@/lib/validation/project";
import { assertFeaturedSlot, unsetOtherShowcases } from "@/lib/projects/rules";

export async function addProject(formData: FormData) {
  const actor = await requirePermission("projects.create");
  const { supabase } = actor;
  const project = parseProjectForm(formData);

  if (project.is_featured) {
    await assertFeaturedSlot(supabase, project.featured_order);
  }

  const image_url = await uploadImage(supabase, formData.get("Image"), "projects");

  const { error: insertError, data: inserted } = await supabase
    .from("projects")
    .insert({ ...project, image_url })
    .select();

  if (insertError) {
    console.error("Insert failed:", insertError.message);
    if (image_url) await removeImage(supabase, image_url);
    throw new Error("Failed to create project");
  }

  if (project.is_showcase && inserted?.[0]) {
    await unsetOtherShowcases(supabase, inserted[0].id);
  }

  await logAudit(actor, {
    action: "project.create",
    entityType: "project",
    entityId: inserted?.[0]?.id ?? null,
    details: { title: project.title, is_featured: project.is_featured, is_showcase: project.is_showcase },
  });

  return inserted;
}
