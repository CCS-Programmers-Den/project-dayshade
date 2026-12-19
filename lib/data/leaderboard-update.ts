"use server";

import {
  LeaderboardEntrySchema,
  parseLeaderboardBoardForm,
} from "../validation/leaderboard-entries";
import { parse } from "csv-parse/sync";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

const MAX_CSV_BYTES = 512 * 1024;
const MAX_CSV_ROWS = 1000;

interface LeaderboardCheckResult {
  success: boolean;
  count: number;
  data: any[];
  errors?: string[];
}

const checkCSV = async (file: File): Promise<LeaderboardCheckResult> => {
  if (!(file instanceof File) || file.size === 0) throw new Error("No file uploaded");
  if (file.size > MAX_CSV_BYTES) throw new Error("CSV file must be 512KB or smaller.");

  if (file.type !== "text/csv" && !file.name.toLowerCase().endsWith(".csv")) {
    throw new Error("Only CSV files are accepted.");
  }

  const text = await file.text();

  let records: any[];
  try {
    records = parse(text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      to: MAX_CSV_ROWS + 1,
    });
  } catch {
    throw new Error("CSV parsing failed. Check the file format.");
  }

  if (records.length > MAX_CSV_ROWS) {
    throw new Error(`CSV exceeds maximum of ${MAX_CSV_ROWS} rows.`);
  }

  const validated: any[] = [];
  const errors: string[] = [];

  records.forEach((row: any, i: number) => {
    const result = LeaderboardEntrySchema.safeParse(row);
    if (result.success) {
      validated.push({
        name: result.data.name,
        points: result.data.points,
        rank: result.data.rank,
      });
    } else {
      errors.push(
        `Row ${i + 1} invalid: ${result.error.issues
          .map((issue) => issue.message)
          .join(", ")}`
      );
    }
  });

  return {
    success: errors.length === 0,
    count: validated.length,
    data: validated,
    errors: errors.length > 0 ? errors : undefined,
  };
};

export async function updateLeaderboards(
  file: File,
  leaderboardId?: string
): Promise<{ validation: LeaderboardCheckResult; db: any }> {
  const actor = await requirePermission("leaderboard.upload_csv");
  const { supabase } = actor;
  const result = await checkCSV(file);

  if (!result.success) {
    throw new Error(
      `Invalid CSV file. Errors:\n${result.errors?.join("\n") ?? ""}`
    );
  }

  const scopedId = leaderboardId && leaderboardId !== "legacy" ? leaderboardId : null;

  // Prefer atomic Postgres RPC transaction when multi-leaderboard migration is applied.
  if (scopedId) {
    const { data: rpcCount, error: rpcError } = await supabase.rpc(
      "replace_leaderboard_entries",
      {
        p_leaderboard_id: scopedId,
        p_entries: result.data,
      }
    );

    if (!rpcError) {
      await logAudit(actor, {
        action: "leaderboard.upload_csv",
        entityType: "leaderboard",
        entityId: scopedId,
        details: { rows: result.count },
      });
      revalidatePath("/admin/leaderboard");
      revalidatePath("/leaderboard");
      return { validation: result, db: rpcCount };
    }
    console.warn("RPC replace_leaderboard_entries unavailable, using fallback:", rpcError.message);
  }

  // Fallback pre-RPC backup + replace
  let oldQuery = supabase.from("leaderboard_entries").select("*");
  if (scopedId) oldQuery = oldQuery.eq("leaderboard_id", scopedId);
  const { data: oldRows, error: fetchError } = await oldQuery;

  if (fetchError) {
    console.error("Failed to read leaderboard:", fetchError.message);
    throw new Error("Failed to read current leaderboard.");
  }

  let delQuery = supabase.from("leaderboard_entries").delete();
  delQuery = scopedId
    ? delQuery.eq("leaderboard_id", scopedId)
    : delQuery.not("id", "is", null);

  const { error: deleteError } = await delQuery;
  if (deleteError) {
    console.error("Failed to clear leaderboard:", deleteError.message);
    throw new Error("Failed to clear leaderboard.");
  }

  const rowsToInsert = scopedId
    ? result.data.map((r) => ({ ...r, leaderboard_id: scopedId }))
    : result.data;

  const { data, error } = await supabase
    .from("leaderboard_entries")
    .insert(rowsToInsert);

  if (error) {
    console.error("Leaderboard insert failed:", error.message);
    if (oldRows?.length) {
      await supabase.from("leaderboard_entries").insert(oldRows);
    }
    throw new Error("Failed to save leaderboard entries.");
  }

  await logAudit(actor, {
    action: "leaderboard.upload_csv",
    entityType: "leaderboard",
    entityId: scopedId ?? "legacy",
    details: { rows: result.count },
  });

  revalidatePath("/admin/leaderboard");
  revalidatePath("/leaderboard");
  return { validation: result, db: data };
}

export async function createLeaderboard(
  formData: FormData
): Promise<{ error?: string; id?: string }> {
  try {
    const actor = await requirePermission("leaderboard.manage_boards");
    const board = parseLeaderboardBoardForm(formData);

    if (board.is_active) {
      await actor.supabase
        .from("leaderboards")
        .update({ is_active: false })
        .eq("is_active", true);
    }

    const { data, error } = await actor.supabase
      .from("leaderboards")
      .insert(board)
      .select("id")
      .single();

    if (error) {
      if (error.code === "23505") {
        return { error: "A leaderboard with that slug already exists." };
      }
      console.error("createLeaderboard error:", error.message);
      return { error: "Failed to create leaderboard. Apply the SQL migration first." };
    }

    await logAudit(actor, {
      action: "leaderboard.create",
      entityType: "leaderboard",
      entityId: data.id,
      details: { title: board.title, slug: board.slug, is_active: board.is_active },
    });

    revalidatePath("/admin/leaderboard");
    revalidatePath("/leaderboard");
    return { id: data.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to create leaderboard" };
  }
}

export async function setActiveLeaderboard(
  boardId: string
): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("leaderboard.manage_boards");
    if (!boardId || boardId === "legacy") return { error: "Invalid leaderboard ID" };

    await actor.supabase
      .from("leaderboards")
      .update({ is_active: false })
      .eq("is_active", true)
      .neq("id", boardId);

    const { error } = await actor.supabase
      .from("leaderboards")
      .update({ is_active: true, updated_at: new Date().toISOString() })
      .eq("id", boardId);

    if (error) {
      console.error("setActiveLeaderboard error:", error.message);
      return { error: "Failed to activate leaderboard" };
    }

    await logAudit(actor, {
      action: "leaderboard.set_active",
      entityType: "leaderboard",
      entityId: boardId,
    });

    revalidatePath("/admin/leaderboard");
    revalidatePath("/leaderboard");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to activate leaderboard" };
  }
}

export async function deleteLeaderboard(
  boardId: string
): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("leaderboard.manage_boards");
    if (!boardId || boardId === "legacy") return { error: "Invalid leaderboard ID" };

    const { error } = await actor.supabase
      .from("leaderboards")
      .delete()
      .eq("id", boardId);

    if (error) {
      console.error("deleteLeaderboard error:", error.message);
      return { error: "Failed to delete leaderboard" };
    }

    await logAudit(actor, {
      action: "leaderboard.delete",
      entityType: "leaderboard",
      entityId: boardId,
    });

    revalidatePath("/admin/leaderboard");
    revalidatePath("/leaderboard");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to delete leaderboard" };
  }
}

export async function addLeaderboardEntry(
  formData: FormData
): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("leaderboard.manage_entries");
    const boardId = String(formData.get("leaderboardId") ?? "");
    const parsed = LeaderboardEntrySchema.safeParse({
      name: formData.get("name"),
      points: formData.get("points"),
      rank: formData.get("rank"),
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Invalid entry" };
    }

    const payload: Record<string, unknown> = {
      name: parsed.data.name,
      points: parsed.data.points,
      rank: parsed.data.rank,
      date_uploaded: new Date().toISOString(),
    };
    if (boardId && boardId !== "legacy") payload.leaderboard_id = boardId;

    const { error } = await actor.supabase
      .from("leaderboard_entries")
      .insert(payload);

    if (error) {
      console.error("addLeaderboardEntry error:", error.message);
      return { error: "Failed to add player entry" };
    }

    await logAudit(actor, {
      action: "leaderboard.entry_add",
      entityType: "leaderboard",
      entityId: boardId || "legacy",
      details: { name: parsed.data.name, rank: parsed.data.rank, points: parsed.data.points },
    });

    revalidatePath("/admin/leaderboard");
    revalidatePath("/leaderboard");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to add entry" };
  }
}

export async function deleteLeaderboardEntry(
  entryId: string
): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("leaderboard.manage_entries");
    if (!entryId) return { error: "Invalid entry ID" };

    const { error } = await actor.supabase
      .from("leaderboard_entries")
      .delete()
      .eq("id", entryId);

    if (error) {
      console.error("deleteLeaderboardEntry error:", error.message);
      return { error: "Failed to delete entry" };
    }

    await logAudit(actor, {
      action: "leaderboard.entry_delete",
      entityType: "leaderboard",
      entityId: entryId,
    });

    revalidatePath("/admin/leaderboard");
    revalidatePath("/leaderboard");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to delete entry" };
  }
}
