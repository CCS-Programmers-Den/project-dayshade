"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import FileUploadForms from "./FileUploadForms";
import type { LeaderboardBoard } from "@/lib/data/leaderboard-queries";
import type { LeaderboardEntry } from "@/lib/validation/leaderboard-entries";
import {
  addLeaderboardEntry,
  createLeaderboard,
  deleteLeaderboard,
  deleteLeaderboardEntry,
  setActiveLeaderboard,
} from "@/lib/data/leaderboard-update";

export default function LeaderboardsAdmin({
  boards,
  selectedBoard,
  entries,
  multiBoardReady,
}: {
  boards: LeaderboardBoard[];
  selectedBoard: LeaderboardBoard;
  entries: LeaderboardEntry[];
  multiBoardReady: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [makeActive, setMakeActive] = useState(boards.length === 0);

  const [rank, setRank] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [points, setPoints] = useState("");

  const totalPoints = entries.reduce((sum, e) => sum + (Number(e.points) || 0), 0);

  function handleCreateBoard(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("title", newTitle);
    fd.set("slug", newSlug);
    fd.set("description", newDesc);
    fd.set("isActive", String(makeActive));

    startTransition(async () => {
      const res = await createLeaderboard(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Created leaderboard "${newTitle}"`);
      setNewTitle("");
      setNewSlug("");
      setNewDesc("");
      if (res.id) router.push(`/admin/leaderboard?board=${res.id}`);
      router.refresh();
    });
  }

  function handleAddEntry(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("leaderboardId", selectedBoard.id);
    fd.set("rank", rank);
    fd.set("name", playerName);
    fd.set("points", points);

    startTransition(async () => {
      const res = await addLeaderboardEntry(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Added ${playerName}`);
      setRank("");
      setPlayerName("");
      setPoints("");
      router.refresh();
    });
  }

  return (
    <div className="container mx-auto space-y-8 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight text-primary">
              {selectedBoard.title}
            </h1>
            {selectedBoard.is_active && <Badge>Active Public Board</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            {selectedBoard.description || "Manage leaderboards, upload CSV rankings, or edit individual entries."}
          </p>
        </div>

        {multiBoardReady && boards.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select leaderboard"
              value={selectedBoard.id}
              onChange={(e) => router.push(`/admin/leaderboard?board=${e.target.value}`)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} {b.is_active ? "(Active)" : ""}
                </option>
              ))}
            </select>
            {!selectedBoard.is_active && selectedBoard.id !== "legacy" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await setActiveLeaderboard(selectedBoard.id);
                    if (res.error) toast.error(res.error);
                    else {
                      toast.success("Set as active public leaderboard");
                      router.refresh();
                    }
                  })
                }
              >
                Set Active
              </Button>
            )}
            {boards.length > 1 && selectedBoard.id !== "legacy" && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isPending}
                onClick={() => {
                  if (!window.confirm(`Delete "${selectedBoard.title}" and all its entries?`)) return;
                  startTransition(async () => {
                    const res = await deleteLeaderboard(selectedBoard.id);
                    if (res.error) toast.error(res.error);
                    else {
                      toast.success("Leaderboard deleted");
                      router.push("/admin/leaderboard");
                      router.refresh();
                    }
                  });
                }}
              >
                Delete Board
              </Button>
            )}
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Upload CSV Standings</CardTitle>
            <CardDescription>
              Replaces entries in <strong>{selectedBoard.title}</strong>.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FileUploadForms leaderboardId={selectedBoard.id} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Board Statistics</CardTitle>
            <CardDescription>Current totals for {selectedBoard.title}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div className="rounded-lg border p-3">
                <p className="text-2xl font-bold">{entries.length}</p>
                <p className="text-xs text-muted-foreground">Total Players</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-2xl font-bold">{totalPoints.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Total Points</p>
              </div>
            </div>

            <form onSubmit={handleAddEntry} className="space-y-2 border-t pt-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Add Entry Manually
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Input
                  type="number"
                  min={1}
                  placeholder="Rank"
                  value={rank}
                  onChange={(e) => setRank(e.target.value)}
                  required
                />
                <Input
                  placeholder="Player name"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  required
                />
                <Input
                  type="number"
                  min={0}
                  placeholder="Points"
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" size="sm" disabled={isPending} className="w-full">
                Add Player
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Create New Leaderboard</CardTitle>
            <CardDescription>
              Add a new season or event leaderboard.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!multiBoardReady ? (
              <p className="text-xs text-muted-foreground">
                Apply the SQL migration in <code>supabase/migrations/</code> to manage multiple named leaderboards.
              </p>
            ) : (
              <form onSubmit={handleCreateBoard} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="lb-title">Title</Label>
                  <Input
                    id="lb-title"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., CodeFest 2027 Finals"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lb-slug">Slug (optional)</Label>
                  <Input
                    id="lb-slug"
                    value={newSlug}
                    onChange={(e) => setNewSlug(e.target.value)}
                    placeholder="codefest-2027-finals"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lb-desc">Description</Label>
                  <Input
                    id="lb-desc"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Optional subtitle"
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Checkbox
                    id="lb-active"
                    checked={makeActive}
                    onCheckedChange={(v) => setMakeActive(Boolean(v))}
                  />
                  <Label htmlFor="lb-active" className="text-xs font-normal">
                    Set as active public leaderboard
                  </Label>
                </div>
                <Button type="submit" size="sm" disabled={isPending}>
                  Create Leaderboard
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Standings ({entries.length})</CardTitle>
          <CardDescription>Rankings in {selectedBoard.title}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Rank</TableHead>
                  <TableHead>Player</TableHead>
                  <TableHead className="text-right">Points</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">
                      No entries yet. Upload a CSV or add players above.
                    </TableCell>
                  </TableRow>
                ) : (
                  entries.map((entry, idx) => (
                    <TableRow key={entry.id ?? `${entry.rank}-${entry.name}-${idx}`}>
                      <TableCell className="font-semibold">#{entry.rank}</TableCell>
                      <TableCell>{entry.name}</TableCell>
                      <TableCell className="text-right font-mono">{entry.points}</TableCell>
                      <TableCell className="text-right">
                        {entry.id && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const res = await deleteLeaderboardEntry(entry.id!);
                                if (res.error) toast.error(res.error);
                                else {
                                  toast.success("Entry removed");
                                  router.refresh();
                                }
                              })
                            }
                          >
                            Remove
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
