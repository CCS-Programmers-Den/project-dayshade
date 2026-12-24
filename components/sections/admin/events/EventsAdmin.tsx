"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ALL_MONTH_CODES, MONTH_NAMES, type MonthCode } from "@/data/events-data";
import {
  deleteEventMilestone,
  deleteEventYear,
  saveEventMilestone,
  saveEventYear,
  seedDefaultEvents,
  type EventMilestoneRow,
  type EventYearRow,
} from "@/lib/events/queries";

export default function EventsAdmin({
  years,
  milestones,
  source,
  migrationPending,
}: {
  years: EventYearRow[];
  milestones: EventMilestoneRow[];
  source: "database" | "static";
  migrationPending: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Year form
  const [yearNum, setYearNum] = useState(String(new Date().getFullYear()));
  const [yearLabel, setYearLabel] = useState("");
  const [yearDesc, setYearDesc] = useState("");

  // Milestone form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [msYear, setMsYear] = useState(
    String(years[0]?.year ?? new Date().getFullYear())
  );
  const [msMonth, setMsMonth] = useState<MonthCode>("JAN");
  const [msDateLabel, setMsDateLabel] = useState("");
  const [msEventType, setMsEventType] = useState("");
  const [msTitle, setMsTitle] = useState("");
  const [msEvents, setMsEvents] = useState("");
  const [msAchievements, setMsAchievements] = useState("");
  const [msLinks, setMsLinks] = useState("");
  const [msExistingImage, setMsExistingImage] = useState<string | null>(null);
  const [msClearImage, setMsClearImage] = useState(false);
  const [fileKey, setFileKey] = useState(0);

  function resetMilestoneForm() {
    setEditingId(null);
    setMsDateLabel("");
    setMsEventType("");
    setMsTitle("");
    setMsEvents("");
    setMsAchievements("");
    setMsLinks("");
    setMsExistingImage(null);
    setMsClearImage(false);
    setFileKey((k) => k + 1);
  }

  function loadMilestone(m: EventMilestoneRow) {
    setEditingId(m.id);
    setMsYear(String(m.year));
    setMsMonth(m.month);
    setMsDateLabel(m.date_label ?? "");
    setMsEventType(m.event_type ?? "");
    setMsTitle(m.title ?? "");
    setMsEvents((m.events ?? []).join("\n"));
    setMsAchievements((m.achievements ?? []).join("\n"));
    setMsLinks((m.links ?? []).map((l) => `${l.label} | ${l.url}`).join("\n"));
    setMsExistingImage(m.image_url);
    setMsClearImage(false);
    setFileKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleYearSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("year", yearNum);
    fd.set("label", yearLabel);
    fd.set("description", yearDesc);

    startTransition(async () => {
      const res = await saveEventYear(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Saved ${yearNum}`);
      setYearLabel("");
      setYearDesc("");
      router.refresh();
    });
  }

  function handleMilestoneSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (editingId) fd.set("id", editingId);
    fd.set("year", msYear);
    fd.set("month", msMonth);
    fd.set("dateLabel", msDateLabel);
    fd.set("eventType", msEventType);
    fd.set("title", msTitle);
    fd.set("events", msEvents);
    fd.set("achievements", msAchievements);
    fd.set("links", msLinks);
    if (msExistingImage) fd.set("existingImage", msExistingImage);
    if (msClearImage) fd.set("clearImage", "true");

    startTransition(async () => {
      const res = await saveEventMilestone(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Saved ${MONTH_NAMES[msMonth]} ${msYear}`);
      resetMilestoneForm();
      router.refresh();
    });
  }

  return (
    <section className="container mx-auto space-y-8 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-primary">Events & Milestones</h1>
          <p className="text-sm text-muted-foreground">
            Manage yearly chapters and monthly event/achievement milestones displayed on /events.
          </p>
        </div>
        {source === "static" && !migrationPending && (
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await seedDefaultEvents();
                if (res.error) {
                  toast.error(res.error);
                  return;
                }
                toast.success("Imported default 2023–2026 timeline into database");
                router.refresh();
              })
            }
          >
            Import Default 2023–2026 Timeline
          </Button>
        )}
      </header>

      {migrationPending && (
        <div className="rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-4 text-sm text-yellow-200">
          The <code>event_years</code> and <code>event_milestones</code> tables are not migrated yet. Public <code>/events</code> is currently serving static fallback data until you apply <code>supabase/migrations/</code>.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Add / Edit Year</CardTitle>
            <CardDescription>Configure a timeline year chapter.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleYearSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ev-year">Year</Label>
                <Input
                  id="ev-year"
                  type="number"
                  min={2000}
                  max={2100}
                  value={yearNum}
                  onChange={(e) => setYearNum(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-label">Title Label</Label>
                <Input
                  id="ev-label"
                  value={yearLabel}
                  onChange={(e) => setYearLabel(e.target.value)}
                  placeholder="e.g., 2026 Milestones"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-desc">Summary</Label>
                <Textarea
                  id="ev-desc"
                  value={yearDesc}
                  onChange={(e) => setYearDesc(e.target.value)}
                  placeholder="Short description of the year..."
                  rows={3}
                />
              </div>
              <Button type="submit" disabled={isPending}>
                Save Year
              </Button>
            </form>

            {years.length > 0 && (
              <div className="mt-6 space-y-2 border-t pt-4">
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Saved Years
                </p>
                {years.map((y) => (
                  <div
                    key={y.year}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                  >
                    <div>
                      <span className="font-semibold">{y.year}</span>
                      {y.label ? ` · ${y.label}` : ""}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setYearNum(String(y.year));
                          setYearLabel(y.label ?? "");
                          setYearDesc(y.description ?? "");
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        disabled={isPending}
                        onClick={() => {
                          if (!window.confirm(`Delete ${y.year} and all its milestones?`)) return;
                          startTransition(async () => {
                            const res = await deleteEventYear(y.year);
                            if (res.error) toast.error(res.error);
                            else {
                              toast.success(`Deleted ${y.year}`);
                              router.refresh();
                            }
                          });
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Save Monthly Milestone</CardTitle>
            <CardDescription>
              Upserts the milestone card for a specific Year + Month slot. Put one event or achievement per line.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleMilestoneSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ms-year">Year</Label>
                  <Input
                    id="ms-year"
                    type="number"
                    min={2000}
                    max={2100}
                    value={msYear}
                    onChange={(e) => setMsYear(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ms-month">Month</Label>
                  <select
                    id="ms-month"
                    value={msMonth}
                    onChange={(e) => setMsMonth(e.target.value as MonthCode)}
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {ALL_MONTH_CODES.map((m) => (
                      <option key={m} value={m}>
                        {m} — {MONTH_NAMES[m]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ms-title">Headline Title</Label>
                  <Input
                    id="ms-title"
                    value={msTitle}
                    onChange={(e) => setMsTitle(e.target.value)}
                    placeholder="e.g., Campus Hackathon"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ms-date-label">Date Label (optional)</Label>
                  <Input
                    id="ms-date-label"
                    value={msDateLabel}
                    onChange={(e) => setMsDateLabel(e.target.value)}
                    placeholder="e.g., OCT 17 or OCT 14–17"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ms-event-type">Event Type (optional)</Label>
                  <Input
                    id="ms-event-type"
                    value={msEventType}
                    onChange={(e) => setMsEventType(e.target.value)}
                    placeholder="e.g., Weekly Session / Workshop"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ms-events">Events (one per line)</Label>
                  <Textarea
                    id="ms-events"
                    rows={4}
                    value={msEvents}
                    onChange={(e) => setMsEvents(e.target.value)}
                    placeholder={"General Assembly\nWeb Dev Workshop"}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ms-ach">Achievements (one per line)</Label>
                  <Textarea
                    id="ms-ach"
                    rows={4}
                    value={msAchievements}
                    onChange={(e) => setMsAchievements(e.target.value)}
                    placeholder={"Champion — Regional Programming Contest"}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ms-links">
                  Facebook Post Links (one per line: <code>Label | https://facebook.com/...</code>)
                </Label>
                <Textarea
                  id="ms-links"
                  rows={3}
                  value={msLinks}
                  onChange={(e) => setMsLinks(e.target.value)}
                  placeholder={"Session #01 | https://www.facebook.com/ccsprogrammersden/posts/..."}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ms-image">Cover Image (PNG, JPEG, WebP · max 5MB)</Label>
                {msExistingImage && (
                  <div className="flex items-center gap-3">
                    <Image
                      src={msExistingImage}
                      alt="Milestone preview"
                      width={160}
                      height={90}
                      className="aspect-video w-36 rounded-md object-cover"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setMsExistingImage(null);
                        setMsClearImage(true);
                      }}
                    >
                      Clear current image
                    </Button>
                  </div>
                )}
                <Input key={fileKey} id="ms-image" name="image" type="file" accept="image/png,image/jpeg,image/webp" />
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving..." : "Save Milestone"}
                </Button>
                <Button type="button" variant="outline" onClick={resetMilestoneForm}>
                  Reset
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Saved Milestones ({milestones.length})</CardTitle>
          <CardDescription>Click Edit on any milestone to load it into the form above.</CardDescription>
        </CardHeader>
        <CardContent>
          {milestones.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No database milestones saved yet.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {milestones.map((m) => (
                <article key={m.id} className="space-y-2 rounded-xl border bg-card p-4">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline">
                      {m.month} {m.year}
                    </Badge>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => loadMilestone(m)}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={isPending}
                        onClick={() => {
                          if (!window.confirm(`Delete ${m.month} ${m.year}?`)) return;
                          startTransition(async () => {
                            const res = await deleteEventMilestone(m.id);
                            if (res.error) toast.error(res.error);
                            else {
                              toast.success("Milestone deleted");
                              router.refresh();
                            }
                          });
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                  {m.image_url && (
                    <Image
                      src={m.image_url}
                      alt={m.title ?? `${m.month} ${m.year}`}
                      width={480}
                      height={270}
                      className="aspect-video w-full rounded-md object-cover"
                    />
                  )}
                  {m.title && <h3 className="font-semibold">{m.title}</h3>}
                  {m.events?.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      <strong>Events ({m.events.length}):</strong> {m.events.join(" · ")}
                    </p>
                  )}
                  {m.achievements?.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      <strong>Achievements ({m.achievements.length}):</strong>{" "}
                      {m.achievements.join(" · ")}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
