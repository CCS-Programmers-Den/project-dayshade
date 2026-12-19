import { z } from "zod";

export const EVENT_MONTH_CODES = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;

export type EventMonthCode = (typeof EVENT_MONTH_CODES)[number];

const EventYearSchema = z.object({
  year: z.coerce
    .number()
    .int("Year must be a whole number.")
    .min(2000, "Year must be 2000 or later.")
    .max(2100, "Year must be 2100 or earlier."),
  label: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).optional(),
});

const EventMilestoneSchema = z.object({
  year: z.coerce
    .number()
    .int("Year must be a whole number.")
    .min(2000, "Year must be 2000 or later.")
    .max(2100, "Year must be 2100 or earlier."),
  month: z.enum(EVENT_MONTH_CODES, { message: "Select a valid month (JAN–DEC)." }),
  title: z.string().trim().max(200).optional(),
  events: z.array(z.string().trim().min(1).max(300)).max(30),
  achievements: z.array(z.string().trim().min(1).max(300)).max(30),
});

function splitLines(raw: FormDataEntryValue | null): string[] {
  if (typeof raw !== "string") return [];
  return raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseEventYearForm(formData: FormData) {
  const labelRaw = formData.get("label");
  const descRaw = formData.get("description");
  const parsed = EventYearSchema.safeParse({
    year: formData.get("year"),
    label: typeof labelRaw === "string" && labelRaw.trim() ? labelRaw.trim() : undefined,
    description: typeof descRaw === "string" && descRaw.trim() ? descRaw.trim() : undefined,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid event year");
  }
  return {
    year: parsed.data.year,
    label: parsed.data.label ?? `${parsed.data.year} Milestones`,
    description: parsed.data.description ?? null,
  };
}

export function parseEventMilestoneForm(formData: FormData) {
  const titleRaw = formData.get("title");
  const parsed = EventMilestoneSchema.safeParse({
    year: formData.get("year"),
    month: formData.get("month"),
    title: typeof titleRaw === "string" && titleRaw.trim() ? titleRaw.trim() : undefined,
    events: splitLines(formData.get("events")),
    achievements: splitLines(formData.get("achievements")),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid milestone");
  }
  const d = parsed.data;
  if (!d.title && d.events.length === 0 && d.achievements.length === 0) {
    throw new Error("Provide at least a title, one event, or one achievement.");
  }
  return {
    year: d.year,
    month: d.month,
    title: d.title ?? null,
    events: d.events,
    achievements: d.achievements,
  };
}
