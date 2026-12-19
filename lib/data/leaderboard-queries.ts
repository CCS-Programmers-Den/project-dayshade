"use server";

import { LeaderboardEntry } from "@/lib/validation/leaderboard-entries";
import { createClient } from "@/utils/supabase/server";

export interface LeaderboardBoard {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const LEGACY_BOARD: LeaderboardBoard = {
  id: "legacy",
  slug: "default",
  title: "PD x CSC Toot Leaderboards",
  description: "Current leaderboard standings",
  is_active: true,
  created_at: new Date(0).toISOString(),
  updated_at: new Date(0).toISOString(),
};

export async function getLeaderboards(): Promise<{
  boards: LeaderboardBoard[];
  multiBoardReady: boolean;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leaderboards")
    .select("*")
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return { boards: [LEGACY_BOARD], multiBoardReady: false };
    }
    console.error("Error fetching leaderboards:", error.message);
    return { boards: [LEGACY_BOARD], multiBoardReady: false };
  }

  return {
    boards: (data ?? []) as LeaderboardBoard[],
    multiBoardReady: true,
  };
}

export async function getEntries(boardId?: string): Promise<LeaderboardEntry[]> {
  try {
    const supabase = await createClient();
    let query = supabase
      .from("leaderboard_entries")
      .select("*")
      .order("rank", { ascending: true });

    if (boardId && boardId !== "legacy") {
      query = query.eq("leaderboard_id", boardId);
    }

    const { data, error } = await query;

    if (error) {
      // Fallback if leaderboard_id column is not migrated yet
      if (boardId && (error.code === "42703" || error.message.includes("leaderboard_id"))) {
        const retry = await supabase
          .from("leaderboard_entries")
          .select("*")
          .order("rank", { ascending: true });
        return (retry.data ?? []) as LeaderboardEntry[];
      }
      console.error("Supabase error:", error);
      throw error;
    }

    return (data ?? []) as LeaderboardEntry[];
  } catch (e) {
    console.error("Failed to fetch leaderboard entries:", e);
    throw e;
  }
}

export async function getActiveLeaderboardWithEntries(): Promise<{
  board: LeaderboardBoard;
  entries: LeaderboardEntry[];
}> {
  const { boards, multiBoardReady } = await getLeaderboards();
  const active = boards.find((b) => b.is_active) ?? boards[0] ?? LEGACY_BOARD;
  const entries = await getEntries(multiBoardReady && active.id !== "legacy" ? active.id : undefined).catch(
    () => []
  );
  return { board: active, entries };
}

export async function getLeaderboardStats() {
  const { board, entries } = await getActiveLeaderboardWithEntries();
  return {
    boardTitle: board.title,
    lastUpdate: entries[0]?.date_uploaded ?? null,
    topEntries: entries.slice(0, 3).map((e) => ({
      rank: e.rank,
      name: e.name,
      points: e.points,
    })),
  };
}
