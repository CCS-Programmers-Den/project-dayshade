"use server";

import { LeaderboardEntrySchema } from "../validation/leaderboard-entries";
import { parse } from "csv-parse/sync";
import { requireAdmin } from "@/lib/auth";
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
      validated.push(result.data);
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

const updateLeaderboards = async (
  file: File
): Promise<{ validation: LeaderboardCheckResult; db: any }> => {
  const supabase = await requireAdmin();
  const result = await checkCSV(file);

  if (!result.success) {
    throw new Error(
      `Invalid CSV file. Errors:\n${result.errors?.join("\n") ?? ""}`
    );
  }

  // Back up current rows so a failed insert can restore them.
  // shortcut: not atomic (no DB transaction), move into a Postgres RPC if concurrent uploads become a thing.
  const { data: oldRows, error: fetchError } = await supabase
    .from("leaderboard_entries")
    .select("*");

  if (fetchError) {
    console.error("Failed to read leaderboard:", fetchError.message);
    throw new Error("Failed to read current leaderboard.");
  }

  const { error: deleteError } = await supabase
    .from("leaderboard_entries")
    .delete()
    .not("id", "is", null);

  if (deleteError) {
    console.error("Failed to clear leaderboard:", deleteError.message);
    throw new Error("Failed to clear leaderboard.");
  }

  const { data, error } = await supabase
    .from("leaderboard_entries")
    .insert(result.data);

  if (error) {
    console.error("Leaderboard insert failed:", error.message);
    if (oldRows?.length) {
      const { error: restoreError } = await supabase
        .from("leaderboard_entries")
        .insert(oldRows);
      if (restoreError) console.error("Failed to restore leaderboard:", restoreError.message);
    }
    throw new Error("Failed to save leaderboard entries.");
  }

  revalidatePath("/admin/leaderboard");
  revalidatePath("/leaderboard");
  return { validation: result, db: data };
};

export { updateLeaderboards };
