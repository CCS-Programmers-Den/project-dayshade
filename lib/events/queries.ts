"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { isAllowedStorageUrl, removeImage, uploadImage } from "@/lib/storage";
import {
  ALL_MONTH_CODES,
  EVENTS_DATA,
  MONTH_NAMES,
  type MilestoneItem,
  type MonthCode,
  type YearMilestones,
} from "@/data/events-data";
import {
  parseEventMilestoneForm,
  parseEventYearForm,
} from "@/lib/validation/event";

export interface EventMilestoneRow {
  id: string;
  year: number;
  month: MonthCode;
  title: string | null;
  image_url: string | null;
  events: string[];
  achievements: string[];
}

export interface EventYearRow {
  year: number;
  label: string | null;
  description: string | null;
}

export async function getEventsTimeline(): Promise<{
  years: YearMilestones[];
  rawYears: EventYearRow[];
  rawMilestones: EventMilestoneRow[];
  source: "database" | "static";
  migrationPending: boolean;
}> {
  try {
    const supabase = await createClient();
    const [{ data: yearRows, error: yErr }, { data: msRows, error: mErr }] =
      await Promise.all([
        supabase.from("event_years").select("*").order("year", { ascending: false }),
        supabase.from("event_milestones").select("*").order("year", { ascending: false }),
      ]);

    if (yErr || mErr) {
      const code = yErr?.code ?? mErr?.code;
      const pending = code === "42P01" || code === "PGRST205";
      return {
        years: EVENTS_DATA,
        rawYears: [],
        rawMilestones: [],
        source: "static",
        migrationPending: pending,
      };
    }

    if (!yearRows || yearRows.length === 0) {
      return {
        years: EVENTS_DATA,
        rawYears: [],
        rawMilestones: [],
        source: "static",
        migrationPending: false,
      };
    }

    const byYear = new Map<number, Map<MonthCode, EventMilestoneRow>>();
    for (const row of (msRows ?? []) as EventMilestoneRow[]) {
      if (!byYear.has(row.year)) byYear.set(row.year, new Map());
      byYear.get(row.year)!.set(row.month, row);
    }

    const years: YearMilestones[] = (yearRows as EventYearRow[]).map((yr) => {
      const monthMap = byYear.get(yr.year) ?? new Map<MonthCode, EventMilestoneRow>();
      const milestones: MilestoneItem[] = ALL_MONTH_CODES.map((month) => {
        const hit = monthMap.get(month);
        if (!hit) {
          return {
            id: `${yr.year}-${month.toLowerCase()}`,
            month,
            fullMonth: MONTH_NAMES[month],
          };
        }
        return {
          id: hit.id,
          month,
          fullMonth: MONTH_NAMES[month],
          title: hit.title ?? undefined,
          image: hit.image_url ?? undefined,
          events: hit.events ?? [],
          achievements: hit.achievements ?? [],
        };
      });
      return {
        year: yr.year,
        label: yr.label ?? `${yr.year} Milestones`,
        description: yr.description ?? undefined,
        milestones,
      };
    });

    return {
      years,
      rawYears: yearRows as EventYearRow[],
      rawMilestones: (msRows ?? []) as EventMilestoneRow[],
      source: "database",
      migrationPending: false,
    };
  } catch (e) {
    console.error("Error loading events timeline:", e);
    return {
      years: EVENTS_DATA,
      rawYears: [],
      rawMilestones: [],
      source: "static",
      migrationPending: false,
    };
  }
}

export async function saveEventYear(formData: FormData): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("events.edit");
    const parsed = parseEventYearForm(formData);

    const { error } = await actor.supabase.from("event_years").upsert({
      year: parsed.year,
      label: parsed.label,
      description: parsed.description,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      console.error("saveEventYear error:", error.message);
      return { error: "Failed to save event year. Did you apply the SQL migration?" };
    }

    await logAudit(actor, {
      action: "event.year_save",
      entityType: "event",
      entityId: String(parsed.year),
      details: { year: parsed.year, label: parsed.label },
    });

    revalidatePath("/events");
    revalidatePath("/admin/events");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to save event year" };
  }
}

export async function deleteEventYear(year: number): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("events.delete");
    if (!Number.isInteger(year)) return { error: "Invalid year" };

    const { data: ms } = await actor.supabase
      .from("event_milestones")
      .select("image_url")
      .eq("year", year);

    const { error } = await actor.supabase.from("event_years").delete().eq("year", year);
    if (error) {
      console.error("deleteEventYear error:", error.message);
      return { error: "Failed to delete event year" };
    }

    for (const row of ms ?? []) {
      if (row.image_url) await removeImage(actor.supabase, row.image_url);
    }

    await logAudit(actor, {
      action: "event.year_delete",
      entityType: "event",
      entityId: String(year),
      details: { year },
    });

    revalidatePath("/events");
    revalidatePath("/admin/events");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to delete year" };
  }
}

export async function saveEventMilestone(formData: FormData): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("events.edit");
    const parsed = parseEventMilestoneForm(formData);

    // Ensure parent year exists
    await actor.supabase.from("event_years").upsert(
      {
        year: parsed.year,
        label: `${parsed.year} Milestones`,
      },
      { onConflict: "year", ignoreDuplicates: true }
    );

    const { data: existing } = await actor.supabase
      .from("event_milestones")
      .select("id, image_url")
      .eq("year", parsed.year)
      .eq("month", parsed.month)
      .maybeSingle();

    const keptImage = formData.get("existingImage");
    if (
      typeof keptImage === "string" &&
      keptImage &&
      !keptImage.startsWith("/assets/") &&
      !isAllowedStorageUrl(keptImage)
    ) {
      return { error: "Invalid existing image URL" };
    }

    const uploadedUrl = await uploadImage(
      actor.supabase,
      formData.get("image"),
      "events"
    );
    const image_url =
      uploadedUrl ??
      (typeof keptImage === "string" && keptImage ? keptImage : existing?.image_url ?? null);

    const { data: saved, error } = await actor.supabase
      .from("event_milestones")
      .upsert(
        {
          year: parsed.year,
          month: parsed.month,
          title: parsed.title,
          image_url,
          events: parsed.events,
          achievements: parsed.achievements,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "year,month" }
      )
      .select("id")
      .single();

    if (error) {
      console.error("saveEventMilestone error:", error.message);
      if (uploadedUrl) await removeImage(actor.supabase, uploadedUrl);
      return { error: "Failed to save milestone. Did you apply the SQL migration?" };
    }

    if (uploadedUrl && existing?.image_url) {
      await removeImage(actor.supabase, existing.image_url);
    }

    await logAudit(actor, {
      action: "event.milestone_save",
      entityType: "event",
      entityId: saved?.id ?? `${parsed.year}-${parsed.month}`,
      details: { year: parsed.year, month: parsed.month, title: parsed.title },
    });

    revalidatePath("/events");
    revalidatePath("/admin/events");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to save milestone" };
  }
}

export async function deleteEventMilestone(id: string): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("events.delete");
    if (!id) return { error: "Invalid milestone ID" };

    const { data: existing } = await actor.supabase
      .from("event_milestones")
      .select("year, month, title, image_url")
      .eq("id", id)
      .maybeSingle();

    const { error } = await actor.supabase.from("event_milestones").delete().eq("id", id);
    if (error) {
      console.error("deleteEventMilestone error:", error.message);
      return { error: "Failed to delete milestone" };
    }

    if (existing?.image_url) await removeImage(actor.supabase, existing.image_url);

    await logAudit(actor, {
      action: "event.milestone_delete",
      entityType: "event",
      entityId: id,
      details: { year: existing?.year, month: existing?.month, title: existing?.title },
    });

    revalidatePath("/events");
    revalidatePath("/admin/events");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to delete milestone" };
  }
}

export async function seedDefaultEvents(): Promise<{ error?: string }> {
  try {
    const actor = await requirePermission("events.create");

    const yearPayload = EVENTS_DATA.map((y) => ({
      year: y.year,
      label: y.label ?? `${y.year} Milestones`,
      description: y.description ?? null,
    }));

    const { error: yErr } = await actor.supabase
      .from("event_years")
      .upsert(yearPayload, { onConflict: "year" });
    if (yErr) {
      console.error("seedDefaultEvents years error:", yErr.message);
      return { error: "Failed to seed event years. Apply the SQL migration first." };
    }

    const milestonePayload = EVENTS_DATA.flatMap((y) =>
      y.milestones
        .filter(
          (m) =>
            Boolean(m.title?.trim()) ||
            (m.events?.length ?? 0) > 0 ||
            (m.achievements?.length ?? 0) > 0
        )
        .map((m) => ({
          year: y.year,
          month: m.month,
          title: m.title ?? null,
          image_url: m.image ?? null,
          events: m.events ?? [],
          achievements: m.achievements ?? [],
        }))
    );

    if (milestonePayload.length > 0) {
      const { error: mErr } = await actor.supabase
        .from("event_milestones")
        .upsert(milestonePayload, { onConflict: "year,month" });
      if (mErr) {
        console.error("seedDefaultEvents milestones error:", mErr.message);
        return { error: "Failed to seed event milestones." };
      }
    }

    await logAudit(actor, {
      action: "event.seed_defaults",
      entityType: "event",
      details: { years: yearPayload.length, milestones: milestonePayload.length },
    });

    revalidatePath("/events");
    revalidatePath("/admin/events");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to seed default events" };
  }
}
