import { z } from "zod";

export const LeaderboardEntrySchema = z.object({
  id: z.string().optional(),
  leaderboard_id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1, "Player name is required.").max(100),
  points: z.coerce.number().int().nonnegative({
    message: "points must be a non-negative integer",
  }),
  rank: z.coerce.number().int().positive({
    message: "rank must be a positive integer",
  }),
  date_uploaded: z.string().optional(),
});

export type LeaderboardEntry = z.infer<typeof LeaderboardEntrySchema>;

export function slugifyBoardTitle(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const LeaderboardBoardSchema = z.object({
  title: z.string().trim().min(2, "Leaderboard title is required.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers, and hyphens.")
    .max(60),
  description: z.string().trim().max(300).optional(),
  isActive: z.boolean().default(false),
});

export function parseLeaderboardBoardForm(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const rawDesc = String(formData.get("description") ?? "").trim();
  const parsed = LeaderboardBoardSchema.safeParse({
    title,
    slug: rawSlug || slugifyBoardTitle(title),
    description: rawDesc || undefined,
    isActive: formData.get("isActive") === "true",
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid leaderboard details.");
  }
  return {
    title: parsed.data.title,
    slug: parsed.data.slug,
    description: parsed.data.description ?? null,
    is_active: parsed.data.isActive,
  };
}
