import { redirect } from "next/navigation";
import { canAccessModule } from "@/lib/roles";
import { getCurrentStaff } from "@/lib/auth";
import { listAdminAccounts } from "@/lib/accounts/actions";
import AccountsManager from "@/components/sections/admin/accounts/AccountsManager";

export default async function AccountsPage() {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login");
  if (!canAccessModule(staff.role, "accounts", staff.permissions)) redirect("/admin");

  const { accounts, hasServiceKey, currentUserId } = await listAdminAccounts();

  return (
    <AccountsManager
      accounts={accounts}
      hasServiceKey={hasServiceKey}
      currentUserId={currentUserId}
    />
  );
}
