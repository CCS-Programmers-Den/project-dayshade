import { z } from "zod";
import { countSentences, MAX_DESCRIPTION_SENTENCES } from "../../data/events-data.ts";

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

const maxFiveSentences = z.string().trim().min(1).max(600).refine(
  (s) => countSentences(s) <= MAX_DESCRIPTION_SENTENCES,
  { message: `Each description must be ${MAX_DESCRIPTION_SENTENCES} sentences or fewer.` }
);

const EventYearSchema = z.object({
  year: z.coerce
    .number()
    .int("Year must be a whole number.")
    .min(2000, "Year must be 2000 or later.")
    .max(2100, "Year must be 2100 or earlier."),
  label: z.string().trim().max(120).optional(),
  description: z
    .string()
    .trim()
    .max(500)
    .refine((s) => !s || countSentences(s) <= MAX_DESCRIPTION_SENTENCES, {
      message: `Description must be ${MAX_DESCRIPTION_SENTENCES} sentences or fewer.`,
    })
    .optional(),
});

const EventMilestoneLinkSchema = z.object({
  label: z.string().trim().min(1).max(160),
  url: z.url({ protocol: /^https?$/, message: "Link must be a valid http(s) URL." }).max(500),
});

const EventMilestoneSchema = z.object({
  id: z.string().uuid().optional(),
  year: z.coerce
    .number()
    .int("Year must be a whole number.")
    .min(2000, "Year must be 2000 or later.")
    .max(2100, "Year must be 2100 or earlier."),
  month: z.enum(EVENT_MONTH_CODES, { message: "Select a valid month (JAN–DEC)." }),
  dateLabel: z.string().trim().max(40).optional(),
  eventType: z.string().trim().max(80).optional(),
  title: z.string().trim().max(200).optional(),
  events: z.array(maxFiveSentences).max(30),
  achievements: z.array(maxFiveSentences).max(30),
  links: z.array(EventMilestoneLinkSchema).max(30).default([]),
});

function splitLines(raw: FormDataEntryValue | null): string[] {
  if (typeof raw !== "string") return [];
  return raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseLinksLines(raw: FormDataEntryValue | null): { label: string; url: string }[] {
  return splitLines(raw).map((line) => {
    const sep = line.indexOf("|");
    if (sep > 0) {
      return {
        label: line.slice(0, sep).trim(),
        url: line.slice(sep + 1).trim(),
      };
    }
    return { label: "View post", url: line.trim() };
  });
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
  const idRaw = formData.get("id");
  const titleRaw = formData.get("title");
  const dateLabelRaw = formData.get("dateLabel");
  const eventTypeRaw = formData.get("eventType");
  const parsed = EventMilestoneSchema.safeParse({
    id: typeof idRaw === "string" && idRaw.trim() ? idRaw.trim() : undefined,
    year: formData.get("year"),
    month: formData.get("month"),
    dateLabel: typeof dateLabelRaw === "string" && dateLabelRaw.trim() ? dateLabelRaw.trim() : undefined,
    eventType: typeof eventTypeRaw === "string" && eventTypeRaw.trim() ? eventTypeRaw.trim() : undefined,
    title: typeof titleRaw === "string" && titleRaw.trim() ? titleRaw.trim() : undefined,
    events: splitLines(formData.get("events")),
    achievements: splitLines(formData.get("achievements")),
    links: parseLinksLines(formData.get("links")),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid milestone");
  }
  const d = parsed.data;
  if (!d.title && d.events.length === 0 && d.achievements.length === 0) {
    throw new Error("Provide at least a title, one event, or one achievement.");
  }
  return {
    id: d.id,
    year: d.year,
    month: d.month,
    date_label: d.dateLabel ?? null,
    event_type: d.eventType ?? null,
    title: d.title ?? null,
    events: d.events,
    achievements: d.achievements,
    links: d.links,
  };
}
