import type { StaffSession } from "@/lib/auth";

const REDACTED_KEYS = new Set([
  "password",
  "newpassword",
  "confirmpassword",
  "secret",
  "token",
]);

export function sanitizeAuditDetails(
  details?: Record<string, unknown>
): Record<string, unknown> {
  if (!details) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(details)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) continue;
    clean[k] = v;
  }
  return clean;
}

export async function logAudit(
  actor: Pick<StaffSession, "supabase" | "user" | "role" | "email">,
  entry: {
    action: string;
    entityType: string;
    entityId?: string | null;
    details?: Record<string, unknown>;
  }
) {
  try {
    let client = actor.supabase;
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { createAdminClient } = await import("@/utils/supabase/admin");
      client = createAdminClient();
    }
    const { error } = await client.from("audit_logs").insert({
      actor_id: actor.user.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId ?? null,
      details: sanitizeAuditDetails(entry.details),
    });
    if (error && error.code !== "42P01" && error.code !== "PGRST205") {
      console.error("Audit log insert failed:", error.message);
    }
  } catch (e) {
    console.error("Audit logging error:", e);
  }
}
