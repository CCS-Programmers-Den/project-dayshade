"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { ALL_ROLES, isValidRole, ROLE_LABELS } from "@/lib/roles";
import type { AuditLogRow } from "@/lib/audit/queries";

export default function AuditLogsView({
  logs,
  migrationPending,
}: {
  logs: AuditLogRow[];
  migrationPending: boolean;
}) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");

  const entityTypes = useMemo(
    () => Array.from(new Set(logs.map((l) => l.entity_type))).sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (roleFilter !== "all" && l.actor_role !== roleFilter) return false;
      if (entityFilter !== "all" && l.entity_type !== entityFilter) return false;
      if (!q) return true;
      return (
        l.actor_email.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        (l.entity_id ?? "").toLowerCase().includes(q) ||
        JSON.stringify(l.details ?? {}).toLowerCase().includes(q)
      );
    });
  }, [logs, search, roleFilter, entityFilter]);

  return (
    <section className="container mx-auto space-y-6 py-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold text-primary">User Audit Logs</h1>
        <p className="text-sm text-muted-foreground">
          Immutable activity log tracking sign-ins, account changes, exports, and content updates across all roles.
        </p>
      </header>

      {migrationPending && (
        <div className="rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-4 text-sm text-yellow-200">
          The <code>audit_logs</code> table has not been created yet. Run the SQL migration in <code>supabase/migrations/</code> to start recording events.
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Activity Trail ({filtered.length})</CardTitle>
          <CardDescription>Showing up to the 300 most recent audit events.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Input
              placeholder="Search email, action, or details..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-sm"
            />
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            >
              <option value="all">All Roles</option>
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by entity"
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            >
              <option value="all">All Modules</option>
              {entityTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      No audit events recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {new Date(log.created_at).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-medium">{log.actor_email}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {isValidRole(log.actor_role)
                            ? ROLE_LABELS[log.actor_role]
                            : log.actor_role}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{log.action}</TableCell>
                      <TableCell className="text-xs">
                        {log.entity_type}
                        {log.entity_id ? ` (${log.entity_id.slice(0, 8)})` : ""}
                      </TableCell>
                      <TableCell className="max-w-md truncate font-mono text-xs text-muted-foreground">
                        {Object.keys(log.details ?? {}).length > 0
                          ? JSON.stringify(log.details)
                          : "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
