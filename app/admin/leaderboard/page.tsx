import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/auth";
import { canAccessModule } from "@/lib/roles";
import {
  getEntries,
  getLeaderboards,
} from "@/lib/data/leaderboard-queries";
import LeaderboardsAdmin from "@/components/sections/admin/leaderboards/LeaderboardsAdmin";

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ board?: string }>;
}) {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login");
  if (!canAccessModule(staff.role, "leaderboard", staff.permissions)) redirect("/admin");

  const { board: requestedBoardId } = await searchParams;
  const { boards, multiBoardReady } = await getLeaderboards();
  const selectedBoard =
    boards.find((b) => b.id === requestedBoardId) ??
    boards.find((b) => b.is_active) ??
    boards[0] ?? {
      id: "legacy",
      slug: "default",
      title: "PD x CSC Toot Leaderboards",
      description: null,
      is_active: true,
      created_at: new Date(0).toISOString(),
      updated_at: new Date(0).toISOString(),
    };

  const entries = await getEntries(
    multiBoardReady && selectedBoard.id !== "legacy" ? selectedBoard.id : undefined
  ).catch(() => []);

  return (
    <LeaderboardsAdmin
      boards={boards}
      selectedBoard={selectedBoard}
      entries={entries}
      multiBoardReady={multiBoardReady}
    />
  );
}
