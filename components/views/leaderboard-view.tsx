import { columns } from "@/components/sections/leaderboard/leaderboard-table/columns";
import { DataTable } from "@/components/sections/leaderboard/leaderboard-table/data-table";
import { getActiveLeaderboardWithEntries } from "@/lib/data/leaderboard-queries";

export default async function LeaderboardView() {
  const { board, entries } = await getActiveLeaderboardWithEntries();
  return (
    <div className="lb-content-width">
      <div className="lg:mx-20">
        <h2 className="shadow-2xl text-center my-2 md:my-3 text-2xl md:text-4xl font-bold text-white z-50">
          {board.title || "Leaderboard"}
        </h2>
        <DataTable
          columns={columns}
          data={entries}
          dateUpdated={entries[0]?.date_uploaded}
        />
      </div>
    </div>
  );
}
