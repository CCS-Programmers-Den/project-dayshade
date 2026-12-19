"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { NavUser } from "./ui/nav-user";
import { User } from "@supabase/supabase-js";
import {
  canAccessModule,
  type AdminModule,
  type Permission,
  type Role,
} from "@/lib/roles";

const navItems: { title: string; url: string; module: AdminModule }[] = [
  { title: "Dashboard", url: "/admin", module: "dashboard" },
  { title: "Recruitment", url: "/admin/recruitment", module: "recruitment" },
  { title: "Projects", url: "/admin/project", module: "projects" },
  { title: "Events", url: "/admin/events", module: "events" },
  { title: "Shop Products", url: "/admin/products", module: "shop" },
  { title: "Leaderboards", url: "/admin/leaderboard", module: "leaderboard" },
  { title: "Audit Logs", url: "/admin/audit", module: "audit" },
  { title: "Accounts & Roles", url: "/admin/accounts", module: "accounts" },
];

type AppSidebarProps = React.ComponentProps<typeof Sidebar> & {
  user: User | null;
  role: Role;
  permissions?: readonly Permission[];
};

export function AppSidebar({ user, role, permissions, ...props }: AppSidebarProps) {
  const pathname = usePathname();
  const allowedItems = navItems.filter((item) =>
    canAccessModule(role, item.module, permissions)
  );

  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <div className="flex items-center gap-2 p-2">
          <Image src="/assets/pd-logo.png" alt="logo" width={50} height={50} />
          <Image
            src="/assets/pd-banner.png"
            alt="banner"
            width={150}
            height={30}
          />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>PD Admin Panel</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {allowedItems.map((item) => {
                const isActive =
                  item.url === "/admin"
                    ? pathname === item.url
                    : pathname === item.url ||
                      pathname.startsWith(item.url + "/");
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive}>
                      <Link href={item.url}>{item.title}</Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} role={role} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
