"use server";

import { requirePermission } from "@/lib/auth";

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export async function getAuditLogs(): Promise<{
  logs: AuditLogRow[];
  migrationPending: boolean;
}> {
  const staff = await requirePermission("audit.view");

  const { data, error } = await staff.supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(300);

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return { logs: [], migrationPending: true };
    }
    console.error("Failed to fetch audit logs:", error.message);
    throw new Error("Failed to fetch audit logs");
  }

  return {
    logs: (data ?? []) as AuditLogRow[],
    migrationPending: false,
  };
}
