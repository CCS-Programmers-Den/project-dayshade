"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ALL_PERMISSIONS,
  arePermissionsCustomized,
  ASSIGNABLE_PERMISSIONS,
  ASSIGNABLE_ROLES,
  isAssignableRole,
  normalizePermissionsForRole,
  PERMISSION_GROUPS,
  ROLE_LABELS,
  type AssignableRole,
  type Permission,
  type Role,
} from "@/lib/roles";
import {
  changeAccountPassword,
  createAdminAccount,
  deleteAdminAccount,
  updateAccountRoleAndStatus,
  type AdminAccountRow,
} from "@/lib/accounts/actions";

function RolePermissionsChecklist({
  role,
  permissions,
  onChange,
  readOnly = false,
}: {
  role: Role;
  permissions: Permission[];
  onChange: (next: Permission[]) => void;
  readOnly?: boolean;
}) {
  const uid = useId();
  const isSuperAdmin = role === "super_admin";
  const customized = arePermissionsCustomized(role, permissions);
  const permSet = new Set<Permission>(permissions);

  const visibleGroups = isSuperAdmin
    ? PERMISSION_GROUPS
    : PERMISSION_GROUPS.filter((g) => !g.superAdminOnly);
  const totalAvailable = isSuperAdmin
    ? ALL_PERMISSIONS.length
    : ASSIGNABLE_PERMISSIONS.length;
  const enabledTotal = isSuperAdmin
    ? ALL_PERMISSIONS.length
    : ASSIGNABLE_PERMISSIONS.filter((p) => permSet.has(p)).length;

  function togglePermission(id: Permission, checked: boolean) {
    if (readOnly || isSuperAdmin) return;
    const next = new Set<Permission>(permSet);
    const prefix = id.split(".")[0];
    const viewId = `${prefix}.view` as Permission;

    if (checked) {
      next.add(id);
      if (ALL_PERMISSIONS.includes(viewId)) next.add(viewId);
    } else {
      next.delete(id);
      if (id.endsWith(".view")) {
        for (const p of ALL_PERMISSIONS) {
          if (p.startsWith(`${prefix}.`)) next.delete(p);
        }
      }
    }
    next.add("dashboard.view");
    onChange(ALL_PERMISSIONS.filter((p) => next.has(p)));
  }

  function toggleGroup(groupItems: { id: Permission }[], checked: boolean) {
    if (readOnly || isSuperAdmin) return;
    const next = new Set<Permission>(permSet);
    for (const item of groupItems) {
      if (checked) next.add(item.id);
      else next.delete(item.id);
    }
    next.add("dashboard.view");
    onChange(ALL_PERMISSIONS.filter((p) => next.has(p)));
  }

  return (
    <fieldset className="space-y-3 rounded-xl border bg-muted/15 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <legend className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span>Permissions</span>
          <span className="font-mono text-xs font-normal text-muted-foreground tabular-nums">
            ({enabledTotal} / {totalAvailable} enabled)
          </span>
          <Badge variant="outline" className="text-xs">
            {ROLE_LABELS[role]}
          </Badge>
          {customized && (
            <Badge variant="secondary" className="text-xs">
              Customized
            </Badge>
          )}
        </legend>

        {!readOnly && !isSuperAdmin && customized && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange(normalizePermissionsForRole(role, null))}
            className="h-8 text-xs transition-transform duration-150 ease-out active:scale-[0.98]"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Reset to {ROLE_LABELS[role]} defaults
          </Button>
        )}
      </div>

      <div className="grid gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-2">
        {visibleGroups.map((group) => {
          const lockedGroup =
            readOnly || isSuperAdmin || group.module === "dashboard";
          const enabledCount = group.items.filter((i) => permSet.has(i.id)).length;
          const allEnabled = enabledCount === group.items.length;
          const groupCheckState: boolean | "indeterminate" = allEnabled
            ? true
            : enabledCount > 0
              ? "indeterminate"
              : false;
          const groupInputId = `${uid}-group-${group.module}`;

          return (
            <fieldset key={group.module} className="bg-background p-4">
              <div className="mb-2.5 flex items-center justify-between gap-2 border-b pb-2">
                <div className="flex items-center gap-2.5">
                  <Checkbox
                    id={groupInputId}
                    checked={groupCheckState}
                    disabled={lockedGroup}
                    onCheckedChange={() =>
                      toggleGroup(group.items, !allEnabled)
                    }
                  />
                  <Label
                    htmlFor={groupInputId}
                    className="cursor-pointer text-sm font-semibold"
                  >
                    <legend className="contents">{group.title}</legend>
                  </Label>
                </div>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {enabledCount}/{group.items.length}
                </span>
              </div>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const isChecked = permSet.has(item.id);
                  const itemLocked = lockedGroup || item.id === "dashboard.view";
                  const itemId = `${uid}-perm-${item.id}`;
                  return (
                    <div
                      key={item.id}
                      className="flex min-h-8 items-center gap-2.5 rounded-md px-1 py-1 hover:bg-muted/40"
                    >
                      <Checkbox
                        id={itemId}
                        checked={isChecked}
                        disabled={itemLocked}
                        onCheckedChange={(v) =>
                          togglePermission(item.id, v === true)
                        }
                      />
                      <Label
                        htmlFor={itemId}
                        className="flex flex-1 cursor-pointer items-baseline justify-between gap-2 text-xs font-normal leading-snug"
                      >
                        <span
                          className={
                            isChecked
                              ? "font-medium text-foreground"
                              : "text-muted-foreground"
                          }
                        >
                          {item.label}
                        </span>
                        <code className="shrink-0 text-[10px] text-muted-foreground">
                          {item.id}
                        </code>
                      </Label>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function AccountsManager({
  accounts,
  hasServiceKey,
  currentUserId,
}: {
  accounts: AdminAccountRow[];
  hasServiceKey: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showCreatePwd, setShowCreatePwd] = useState(false);
  const [role, setRole] = useState<AssignableRole>("admin");
  const [createPermissions, setCreatePermissions] = useState<Permission[]>(() =>
    normalizePermissionsForRole("admin", null)
  );

  // Edit permissions dialog state
  const [permTarget, setPermTarget] = useState<AdminAccountRow | null>(null);
  const [editRole, setEditRole] = useState<Role>("admin");
  const [editPermissions, setEditPermissions] = useState<Permission[]>([]);

  // Password dialog state
  const [pwdTarget, setPwdTarget] = useState<AdminAccountRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPwd, setShowNewPwd] = useState(false);

  function handleCreateRoleSelect(nextRole: AssignableRole) {
    setRole(nextRole);
    setCreatePermissions(normalizePermissionsForRole(nextRole, null));
  }

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("fullName", fullName);
    fd.set("email", email);
    fd.set("password", password);
    fd.set("role", role);
    fd.set("permissions", createPermissions.join(","));

    startTransition(async () => {
      const res = await createAdminAccount(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Account created for ${email}`);
      setFullName("");
      setEmail("");
      setPassword("");
      setShowCreatePwd(false);
      handleCreateRoleSelect("admin");
      router.refresh();
    });
  }

  function handleRoleOrStatusChange(
    target: AdminAccountRow,
    nextRole: AssignableRole,
    nextActive: boolean,
    nextPermissions?: Permission[]
  ) {
    const fd = new FormData();
    fd.set("userId", target.user_id);
    fd.set("role", nextRole);
    fd.set("isActive", String(nextActive));
    const perms =
      nextPermissions ??
      (nextRole === target.role
        ? target.permissions
        : normalizePermissionsForRole(nextRole, null));
    fd.set("permissions", perms.join(","));

    startTransition(async () => {
      const res = await updateAccountRoleAndStatus(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Updated ${target.email}`);
      setPermTarget(null);
      router.refresh();
    });
  }

  function openPermissionsModal(acc: AdminAccountRow) {
    setPermTarget(acc);
    setEditRole(acc.role);
    setEditPermissions(acc.permissions);
  }

  function handlePasswordSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pwdTarget) return;
    const fd = new FormData();
    fd.set("userId", pwdTarget.user_id);
    fd.set("newPassword", newPassword);
    fd.set("confirmPassword", confirmPassword);

    startTransition(async () => {
      const res = await changeAccountPassword(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Password updated for ${pwdTarget.email}`);
      setPwdTarget(null);
      setNewPassword("");
      setConfirmPassword("");
      setShowNewPwd(false);
      router.refresh();
    });
  }

  return (
    <section className="container mx-auto space-y-8 py-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-7 w-7 text-primary" aria-hidden="true" />
          <h1 className="text-3xl font-bold text-primary">Accounts & Roles</h1>
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Create staff accounts, inspect or customize role permission checkboxes, and reset passwords.
        </p>
      </header>

      {!hasServiceKey && (
        <div
          role="status"
          className="rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-4 text-sm text-yellow-200"
        >
          <strong>Setup required:</strong> Add <code>SUPABASE_SERVICE_ROLE_KEY</code> to{" "}
          <code>.env.local</code> and apply <code>supabase/migrations/</code> to create accounts and change passwords.
        </div>
      )}

      <div className="max-w-5xl rounded-xl border bg-card p-6">
        <div className="mb-5 space-y-1">
          <h2
            id="create-staff-heading"
            className="flex items-center gap-2 text-lg font-semibold"
          >
            <UserPlus className="h-5 w-5 text-primary" aria-hidden="true" />
            Create Staff Account
          </h2>
          <p className="text-sm text-muted-foreground">
            Choose an Assigned Role to auto-check its default permissions, then toggle individual checkboxes as needed.
          </p>
        </div>

        <form
          aria-labelledby="create-staff-heading"
          onSubmit={handleCreate}
          className="space-y-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="acc-name">Full Name</Label>
              <Input
                id="acc-name"
                name="fullName"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Dela Cruz"
                required
                minLength={2}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="acc-email">Email</Label>
              <Input
                id="acc-email"
                name="email"
                type="email"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="handler@progden.org"
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="acc-password">Initial Password</Label>
                <span id="acc-password-hint" className="text-xs text-muted-foreground">
                  8+ characters
                </span>
              </div>
              <div className="relative">
                <Input
                  id="acc-password"
                  name="password"
                  type={showCreatePwd ? "text" : "password"}
                  autoComplete="new-password"
                  aria-describedby="acc-password-hint"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-pressed={showCreatePwd}
                  aria-label={showCreatePwd ? "Hide initial password" : "Show initial password"}
                  onClick={() => setShowCreatePwd((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {showCreatePwd ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="acc-role">Assigned Role</Label>
              <select
                id="acc-role"
                name="role"
                value={role}
                onChange={(e) =>
                  handleCreateRoleSelect(e.target.value as AssignableRole)
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {ASSIGNABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <RolePermissionsChecklist
            role={role}
            permissions={createPermissions}
            onChange={setCreatePermissions}
          />

          <div>
            <Button
              type="submit"
              disabled={isPending || !hasServiceKey}
              className="transition-transform duration-150 ease-out active:scale-[0.98]"
            >
              {isPending ? "Creating account..." : "Create Account"}
            </Button>
          </div>
        </form>
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tabular-nums">
            Staff Accounts ({accounts.length})
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage assigned roles, granular permission checkboxes, active status, and passwords.
          </p>
        </div>

        <div className="overflow-x-auto rounded-md border">
          <Table>
            <caption className="sr-only">
              Staff accounts, assigned roles, permissions, and password actions
            </caption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Name</TableHead>
                <TableHead scope="col">Email</TableHead>
                <TableHead scope="col">Assigned Role</TableHead>
                <TableHead scope="col">Permissions</TableHead>
                <TableHead scope="col">Active</TableHead>
                <TableHead scope="col">Last Sign-In</TableHead>
                <TableHead scope="col" className="text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((acc) => {
                const isSelf = acc.user_id === currentUserId;
                const isTargetSuperAdmin = acc.role === "super_admin";
                const customized = arePermissionsCustomized(
                  acc.role,
                  acc.permissions
                );
                const permTotal = isTargetSuperAdmin
                  ? ALL_PERMISSIONS.length
                  : ASSIGNABLE_PERMISSIONS.length;
                const permEnabled = isTargetSuperAdmin
                  ? ALL_PERMISSIONS.length
                  : acc.permissions.filter((p) =>
                      (ASSIGNABLE_PERMISSIONS as readonly string[]).includes(p)
                    ).length;

                return (
                  <TableRow key={acc.user_id}>
                    <TableCell className="font-medium">
                      {acc.full_name || "—"}
                      {isSelf && (
                        <Badge variant="outline" className="ml-2 text-[10px]">
                          You
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{acc.email}</TableCell>
                    <TableCell>
                      {isTargetSuperAdmin ? (
                        <Badge variant="default" className="text-xs">
                          {ROLE_LABELS.super_admin}
                        </Badge>
                      ) : (
                        <select
                          aria-label={`Assigned Role for ${acc.email}`}
                          value={acc.role}
                          disabled={isPending || isSelf || !hasServiceKey}
                          onChange={(e) =>
                            handleRoleOrStatusChange(
                              acc,
                              e.target.value as AssignableRole,
                              acc.is_active
                            )
                          }
                          className="h-8 rounded-md border bg-background px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {ASSIGNABLE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Permissions (${permEnabled}/${permTotal}) for ${acc.email}`}
                        onClick={() => openPermissionsModal(acc)}
                        className="h-8 gap-1.5 text-xs tabular-nums transition-transform duration-150 ease-out active:scale-[0.98]"
                      >
                        <SlidersHorizontal
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Permissions ({permEnabled}/{permTotal})
                        {customized && (
                          <Badge
                            variant="secondary"
                            className="ml-1 px-1.5 py-0 text-[10px]"
                          >
                            Custom
                          </Badge>
                        )}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <Switch
                        aria-label={`Active status for ${acc.email}`}
                        checked={acc.is_active}
                        disabled={
                          isPending ||
                          isSelf ||
                          isTargetSuperAdmin ||
                          !hasServiceKey
                        }
                        onCheckedChange={(checked) => {
                          if (!isAssignableRole(acc.role)) return;
                          handleRoleOrStatusChange(
                            acc,
                            acc.role,
                            checked,
                            acc.permissions
                          );
                        }}
                      />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {acc.last_sign_in_at
                        ? new Date(acc.last_sign_in_at).toLocaleString()
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Change Password for ${acc.email}`}
                          disabled={isPending || !hasServiceKey}
                          onClick={() => {
                            setPwdTarget(acc);
                            setNewPassword("");
                            setConfirmPassword("");
                            setShowNewPwd(false);
                          }}
                          className="transition-transform duration-150 ease-out active:scale-[0.98]"
                        >
                          <KeyRound
                            className="mr-1.5 h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Change Password
                        </Button>
                        {!isSelf && !isTargetSuperAdmin && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            aria-label={`Delete account ${acc.email}`}
                            disabled={isPending}
                            onClick={() => {
                              if (
                                !window.confirm(`Remove account ${acc.email}?`)
                              ) {
                                return;
                              }
                              startTransition(async () => {
                                const res = await deleteAdminAccount(
                                  acc.user_id
                                );
                                if (res.error) toast.error(res.error);
                                else {
                                  toast.success(`Removed ${acc.email}`);
                                  router.refresh();
                                }
                              });
                            }}
                            className="transition-transform duration-150 ease-out active:scale-[0.98]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Role & Granular Permissions Modal */}
      <Dialog
        open={Boolean(permTarget)}
        onOpenChange={(open) => {
          if (!open) setPermTarget(null);
        }}
      >
        <DialogContent className="max-h-[88vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assigned Role & Permissions</DialogTitle>
            <DialogDescription>
              Inspect or customize granular permissions for{" "}
              <strong>{permTarget?.email}</strong>.
            </DialogDescription>
          </DialogHeader>

          {permTarget && (
            <div className="space-y-4">
              {permTarget.role === "super_admin" ? (
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium">Role:</span>
                  <Badge>{ROLE_LABELS.super_admin}</Badge>
                  <span className="text-xs text-muted-foreground">
                    (Owner account — all permissions enabled)
                  </span>
                </div>
              ) : (
                <div className="max-w-xs space-y-1.5">
                  <Label htmlFor="edit-acc-role">Assigned Role</Label>
                  <select
                    id="edit-acc-role"
                    value={editRole}
                    disabled={
                      permTarget.user_id === currentUserId || !hasServiceKey
                    }
                    onChange={(e) => {
                      const nextRole = e.target.value as AssignableRole;
                      setEditRole(nextRole);
                      setEditPermissions(
                        normalizePermissionsForRole(nextRole, null)
                      );
                    }}
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {ASSIGNABLE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <RolePermissionsChecklist
                role={editRole}
                permissions={editPermissions}
                onChange={setEditPermissions}
                readOnly={
                  permTarget.user_id === currentUserId ||
                  permTarget.role === "super_admin" ||
                  !hasServiceKey
                }
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPermTarget(null)}
                >
                  Close
                </Button>
                {permTarget.user_id !== currentUserId &&
                  permTarget.role !== "super_admin" &&
                  isAssignableRole(editRole) && (
                    <Button
                      type="button"
                      disabled={isPending || !hasServiceKey}
                      onClick={() =>
                        handleRoleOrStatusChange(
                          permTarget,
                          editRole,
                          permTarget.is_active,
                          editPermissions
                        )
                      }
                      className="transition-transform duration-150 ease-out active:scale-[0.98]"
                    >
                      {isPending ? "Saving..." : "Save Role & Permissions"}
                    </Button>
                  )}
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Change Password Modal */}
      <Dialog
        open={Boolean(pwdTarget)}
        onOpenChange={(open) => {
          if (!open) setPwdTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>
              Set a new password for <strong>{pwdTarget?.email}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="new-pwd">New Password</Label>
                <span id="new-pwd-hint" className="text-xs text-muted-foreground">
                  At least 8 characters
                </span>
              </div>
              <div className="relative">
                <Input
                  id="new-pwd"
                  name="newPassword"
                  type={showNewPwd ? "text" : "password"}
                  autoComplete="new-password"
                  aria-describedby="new-pwd-hint"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-pressed={showNewPwd}
                  aria-label={showNewPwd ? "Hide new password" : "Show new password"}
                  onClick={() => setShowNewPwd((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {showNewPwd ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-pwd">Confirm New Password</Label>
              <Input
                id="confirm-pwd"
                name="confirmPassword"
                type={showNewPwd ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPwdTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="transition-transform duration-150 ease-out active:scale-[0.98]"
              >
                {isPending ? "Saving..." : "Update Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
