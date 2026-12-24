import { AppSidebar } from "@/components/app-sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { resolveUserRoleAndPermissions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

async function signOutAndRedirect() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const resolved = await resolveUserRoleAndPermissions(supabase, user);

  if (!resolved) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold">Account Inactive or Unauthorized</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Your account ({user.email ?? "unknown"}) is inactive or has no active staff role.
          Sign out to switch accounts or contact a Super Admin.
        </p>
        <form action={signOutAndRedirect}>
          <Button type="submit" variant="outline">
            Sign out
          </Button>
        </form>
      </div>
    );
  }

  const staff = {
    user,
    role: resolved.role,
    permissions: resolved.permissions,
  };

  return (
    <SidebarProvider>
      <AppSidebar user={staff.user} role={staff.role} permissions={staff.permissions} />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b px-4">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-[orientation=vertical]:h-4"
            />
            <h1 className="text-lg font-semibold">Progden Admin Panel</h1>
          </div>
          <Badge variant="outline" className="text-xs">
            {ROLE_LABELS[staff.role]}
          </Badge>
        </header>

        <div className="flex flex-1 flex-col gap-4 p-4">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
