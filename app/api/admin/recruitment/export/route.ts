import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { buildXlsx } from "@/lib/xlsx";

interface MemberExportRow {
  name: string;
  student_number: string;
  course: string;
  year: string;
  student_email: string;
  facebook_link: string;
  team: string;
  status: string;
  created_at?: string;
}

export async function GET(request: NextRequest) {
  let actor;
  try {
    actor = await requirePermission("recruitment.export");
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unauthorized";
    return NextResponse.json(
      { error: msg },
      { status: msg.startsWith("Forbidden") ? 403 : 401 }
    );
  }

  const sp = request.nextUrl.searchParams;
  const q = sp.get("q")?.trim().toLowerCase() ?? "";
  const course = sp.get("course")?.trim() ?? "";
  const year = sp.get("year")?.trim() ?? "";
  const team = sp.get("team")?.trim() ?? "";
  const status = sp.get("status")?.trim() ?? "";

  const escapeLike = (s: string) => s.replace(/[%_\\]/g, "\\$&");

  let query = actor.supabase
    .from("members")
    .select("*")
    .order("created_at", { ascending: false });

  if (q) query = query.ilike("name", `%${escapeLike(q)}%`);
  if (course) query = query.eq("course", course);
  if (year) query = query.eq("year", year);
  if (team) query = query.ilike("team", `%${escapeLike(team)}%`);
  if (status) query = query.eq("status", status);

  const { data, error } = await query;

  if (error) {
    console.error("Failed to export members:", error.message);
    return NextResponse.json({ error: "Failed to export recruitment data" }, { status: 500 });
  }

  const filtered = (data ?? []) as MemberExportRow[];

  const buffer = buildXlsx(
    "Members Recruitment",
    [
      { header: "#", width: 6, value: (_r, idx) => idx + 1 },
      { header: "Full Name", width: 28, value: (r) => r.name },
      { header: "Student Number", width: 18, value: (r) => r.student_number },
      { header: "Course", width: 12, value: (r) => r.course },
      { header: "Year Level", width: 14, value: (r) => r.year },
      { header: "Student Email", width: 34, value: (r) => r.student_email },
      { header: "Facebook Profile", width: 38, value: (r) => r.facebook_link },
      { header: "Team(s)", width: 22, value: (r) => r.team },
      { header: "Status", width: 14, value: (r) => r.status },
      {
        header: "Applied At",
        width: 22,
        value: (r) => (r.created_at ? new Date(r.created_at).toISOString() : ""),
      },
    ],
    filtered
  );

  await logAudit(actor, {
    action: "recruitment.export_excel",
    entityType: "member",
    details: {
      exported_rows: filtered.length,
      filters: { q: q || undefined, course: course || undefined, year: year || undefined, team: team || undefined, status: status || undefined },
    },
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="progden-recruitment-${dateTag}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
