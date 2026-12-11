import { z } from "zod";

export const LeaderboardEntrySchema = z.object({
  name: z.string().trim().min(1).max(100),
  points: z.coerce.number().int().nonnegative({
    message: "points must be a non-negative integer",
  }),
  rank: z.coerce.number().int().positive({
    message: "rank must be a positive integer",
  }),
  date_uploaded: z.string().optional(),
});

export type LeaderboardEntry = z.infer<typeof LeaderboardEntrySchema>;
