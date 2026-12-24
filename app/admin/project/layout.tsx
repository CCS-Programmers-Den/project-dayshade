import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/auth";
import { canAccessModule } from "@/lib/roles";

export default async function AdminProjectsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login");
  if (!canAccessModule(staff.role, "projects", staff.permissions)) redirect("/admin");
  return <>{children}</>;
}
