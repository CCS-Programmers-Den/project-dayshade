import React from "react";
import { redirect } from "next/navigation";
import { columns } from "@/components/sections/admin/recruitments/column";
import { DataTable } from "@/components/sections/admin/recruitments/data-table";
import { Label } from "@/components/ui/label";
import { getCurrentStaff } from "@/lib/auth";
import { canAccessModule } from "@/lib/roles";
import { getMembers } from "@/lib/members/getMembers";

const Page = async () => {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login");
  if (!canAccessModule(staff.role, "recruitment", staff.permissions)) redirect("/admin");

  const members = await getMembers();

  return (
    <section className="container mx-auto py-10 space-y-6">
      <div className="flex flex-col gap-1">
        <Label className="text-3xl font-bold text-primary">Recruitment</Label>
        <p className="text-sm text-muted-foreground">
          Review member applications, update statuses, and export filtered records to Excel (.xlsx).
        </p>
      </div>

      <DataTable columns={columns} data={members} />
    </section>
  );
};

export default Page;
