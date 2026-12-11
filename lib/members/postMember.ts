"use server";

import { createClient } from "@/utils/supabase/server";
import { MemberSchema } from "@/lib/validation/member";
import { getRecruitmentStatus } from "@/lib/data/setting-queries";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function addMember(formData: FormData) {
  await enforceRateLimit("join", 5, 15 * 60 * 1000);

  const { is_open_recruitment } = await getRecruitmentStatus();
  if (!is_open_recruitment) {
    throw new Error("Recruitment is currently closed.");
  }

  const parsed = MemberSchema.safeParse({
    name: formData.get("name"),
    studentNumber: formData.get("studentNumber"),
    course: formData.get("course"),
    yearLevel: formData.get("yearLevel"),
    studentEmail: formData.get("studentEmail"),
    fbLink: formData.get("fbLink"),
    team: String(formData.get("team") ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid application");
  }

  const m = parsed.data;
  const supabase = await createClient();
  const normalizedEmail = m.studentEmail.toLowerCase();

  // shortcut: once members.student_email has a UNIQUE constraint and anon SELECT is revoked in RLS, selectError is ignored and 23505 handles duplicates.
  const { data: existing, error: selectError } = await supabase
    .from("members")
    .select("id")
    .eq("student_email", normalizedEmail)
    .maybeSingle();

  if (!selectError && existing) {
    throw new Error("This email has already submitted an application.");
  }

  const { error: insertError } = await supabase.from("members").insert({
    name: m.name,
    student_number: m.studentNumber,
    course: m.course,
    year: m.yearLevel,
    student_email: normalizedEmail,
    facebook_link: m.fbLink,
    team: m.team.join(", "),
    status: "pending",
    member_type: "applicant",
  });

  if (insertError) {
    if (insertError.code === "23505") {
      throw new Error("This email has already submitted an application.");
    }
    console.error("Insert failed:", insertError.message);
    throw new Error("Failed to submit application");
  }

  return { success: true };
}
