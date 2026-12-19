import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/auth";
import { canAccessModule } from "@/lib/roles";
import { getAuditLogs } from "@/lib/audit/queries";
import AuditLogsView from "@/components/sections/admin/audit/AuditLogsView";

export default async function AuditPage() {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login");
  if (!canAccessModule(staff.role, "audit", staff.permissions)) redirect("/admin");

  const { logs, migrationPending } = await getAuditLogs();

  return <AuditLogsView logs={logs} migrationPending={migrationPending} />;
}
