import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/auth";
import { canAccessModule } from "@/lib/roles";
import { getEventsTimeline } from "@/lib/events/queries";
import EventsAdmin from "@/components/sections/admin/events/EventsAdmin";

export default async function AdminEventsPage() {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login");
  if (!canAccessModule(staff.role, "events", staff.permissions)) redirect("/admin");

  const { rawYears, rawMilestones, source, migrationPending } =
    await getEventsTimeline();

  return (
    <EventsAdmin
      years={rawYears}
      milestones={rawMilestones}
      source={source}
      migrationPending={migrationPending}
    />
  );
}
