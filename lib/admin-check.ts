import type { User } from "@supabase/supabase-js";

export function isAdminUser(
  user: User | null,
  adminEmailsEnv = process.env.ADMIN_EMAILS
): boolean {
  if (!user) return false;
  if (user.app_metadata?.role === "admin") return true;

  const allowlist = (adminEmailsEnv ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  // shortcut: allows any authenticated user until ADMIN_EMAILS or app_metadata.role is set; set ADMIN_EMAILS in prod and disable public Supabase signups.
  if (allowlist.length === 0) return true;
  return Boolean(user.email && allowlist.includes(user.email.toLowerCase()));
}
