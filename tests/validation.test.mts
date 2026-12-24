import test from "node:test";
import assert from "node:assert/strict";
import {
  LeaderboardEntrySchema,
  parseLeaderboardBoardForm,
} from "../lib/validation/leaderboard-entries.ts";
import { parseProductForm, parseShopCategoryForm } from "../lib/validation/product.ts";
import { extractYouTubeId, getProjectImageUrl } from "../lib/projects/utils.ts";
import { MemberSchema } from "../lib/validation/member.ts";
import { parseProjectForm } from "../lib/validation/project.ts";
import { detectRasterImageType, isAllowedStorageUrl } from "../lib/storage.ts";
import { safeHttpUrl } from "../lib/utils.ts";
import {
  ALL_PERMISSIONS,
  ALL_ROLES,
  arePermissionsCustomized,
  ASSIGNABLE_ROLES,
  canAccessModule,
  canManageAccounts,
  hasPermission,
  isAssignableRole,
  normalizePermissionsForRole,
  PERMISSION_GROUPS,
  requiredModuleForPath,
} from "../lib/roles.ts";
import {
  ChangePasswordSchema,
  CreateAccountSchema,
  UpdateRoleStatusSchema,
} from "../lib/validation/account.ts";
import { sanitizeAuditDetails } from "../lib/audit.ts";
import {
  parseEventMilestoneForm,
  parseEventYearForm,
} from "../lib/validation/event.ts";
import { countSentences, limitSentences } from "../data/events-data.ts";
import { buildXlsx, sanitizeSpreadsheetText } from "../lib/xlsx.ts";
import { FileUploadSchema } from "../lib/validation/file-upload.ts";
import { checkRateLimitKey } from "../lib/rate-limit.ts";
import { resolveUserRoleAndPermissions } from "../lib/auth.ts";

function toFormData(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

test("LeaderboardEntrySchema and parseLeaderboardBoardForm validate boards and entries", () => {
  const ok = LeaderboardEntrySchema.safeParse({ name: "Alice", points: "120", rank: "1" });
  assert.equal(ok.success, true);
  assert.deepEqual(ok.data, { name: "Alice", points: 120, rank: 1 });

  assert.equal(LeaderboardEntrySchema.safeParse({ name: "", points: 10, rank: 1 }).success, false);
  assert.equal(LeaderboardEntrySchema.safeParse({ name: "x".repeat(101), points: 10, rank: 1 }).success, false);
  assert.equal(LeaderboardEntrySchema.safeParse({ name: "Bob", points: -5, rank: 1 }).success, false);
  assert.equal(LeaderboardEntrySchema.safeParse({ name: "Bob", points: 10, rank: 0 }).success, false);

  const board = parseLeaderboardBoardForm(
    toFormData({ title: "CodeFest 2027 Finals!", isActive: "true" })
  );
  assert.deepEqual(board, {
    title: "CodeFest 2027 Finals!",
    slug: "codefest-2027-finals",
    description: null,
    is_active: true,
  });
});

test("parseProductForm and parseShopCategoryForm validate dynamic categories, stock, status, and sizes", () => {
  const valid = parseProductForm(
    toFormData({
      title: "  PD Hoodie  ",
      category: "tote-bags",
      price: "499.5",
      stock: "25",
      status: "preorder",
      sizes: "S, M, L, XL",
      featured_order: "2",
      description: "Comfy",
    })
  );
  assert.deepEqual(valid, {
    title: "PD Hoodie",
    description: "Comfy",
    category: "tote-bags",
    price: 499.5,
    featured_order: 2,
    stock: 25,
    status: "preorder",
    sizes: ["S", "M", "L", "XL"],
  });

  const minimal = parseProductForm(toFormData({ title: "Lanyard", category: "lanyards" }));
  assert.equal(minimal.price, null);
  assert.equal(minimal.stock, 0);
  assert.equal(minimal.status, "available");
  assert.deepEqual(minimal.sizes, []);

  assert.deepEqual(parseShopCategoryForm(toFormData({ name: "Enamel Pins" })), {
    name: "Enamel Pins",
    slug: "enamel-pins",
  });

  assert.throws(() => parseProductForm(toFormData({ title: "", category: "shirts" })), /title is required/);
  assert.throws(() => parseProductForm(toFormData({ title: "Mug", category: "bad/slug!!" })), /Invalid product category/);
  assert.throws(() => parseProductForm(toFormData({ title: "Tee", category: "shirts", price: "-1" })), /positive number/);
  assert.throws(() => parseProductForm(toFormData({ title: "Tee", category: "shirts", stock: "-3" })), /Stock/);
  assert.throws(() => parseProductForm(toFormData({ title: "Tee", category: "shirts", status: "bogus" })), /Invalid product status/);
});

test("extractYouTubeId and getProjectImageUrl handle standard formats and fallbacks", () => {
  assert.equal(extractYouTubeId("dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5s"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeId("https://www.youtube.com/embed/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeId("not-a-url"), null);
  assert.equal(extractYouTubeId(undefined), null);

  assert.equal(getProjectImageUrl("https://youtu.be/dQw4w9WgXcQ", "https://cdn/img.png"), "https://cdn/img.png");
  assert.equal(
    getProjectImageUrl("https://youtu.be/dQw4w9WgXcQ"),
    "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
  );
  assert.equal(getProjectImageUrl(undefined, undefined), "/assets/placeholder.png");
});

test("MemberSchema enforces TSU email, Facebook http(s) URL, student number, and team selection", () => {
  const base = {
    name: "Jane Doe",
    studentNumber: "2025000001",
    course: "BSCS",
    yearLevel: "2nd Year",
    studentEmail: "j.doe@student.tsu.edu.ph",
    fbLink: "https://facebook.com/janedoe",
    team: ["WADT", "MMP"],
  };
  assert.equal(MemberSchema.safeParse(base).success, true);
  assert.equal(MemberSchema.safeParse({ ...base, fbLink: "https://www.fb.com/janedoe" }).success, true);
  assert.equal(MemberSchema.safeParse({ ...base, fbLink: "javascript:void(0)" }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, fbLink: "data:text/html,<h1>x</h1>" }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, fbLink: "https://phishing.example/facebook.com" }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, studentEmail: "j.doe@gmail.com" }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, studentNumber: "12345" }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, team: [] }).success, false);
});

test("parseProjectForm parses valid project FormData and rejects unsafe URL schemes", () => {
  const base = {
    Title: "Dayshade",
    Description: "Org website and admin dashboard",
    Developers: "Alice, Bob ",
    Tags: "Next.js, Supabase",
    YTLinks: "",
    SiteURL: "https://progden.org",
    PublishedDate: "2026-12-10",
    MonthlyShowcase: "false",
    FeaturedShowcase: "true",
    CurrentShowcase: "true",
    FeaturedOrder: "1",
  };
  const parsed = parseProjectForm(toFormData(base));
  assert.equal(parsed.title, "Dayshade");
  assert.deepEqual(parsed.devs, ["Alice", "Bob"]);

  assert.throws(() => parseProjectForm(new FormData()), /Title is required/);
  assert.throws(() => parseProjectForm(toFormData({ ...base, SiteURL: "javascript:void(0)" })), /http\(s\) URL/);
  assert.throws(() => parseProjectForm(toFormData({ ...base, YTLinks: "data:text/html,x" })), /http\(s\) YouTube URL/);
});

test("detectRasterImageType, isAllowedStorageUrl, and safeHttpUrl enforce upload and link safety", () => {
  assert.deepEqual(
    detectRasterImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    { mime: "image/png", ext: "png" }
  );
  assert.equal(detectRasterImageType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'>")), null);

  const supa = "https://egnxpwlgexlmbbmyinii.supabase.co";
  assert.equal(isAllowedStorageUrl(`${supa}/storage/v1/object/public/projects-image/events/a.png`, supa), true);
  assert.equal(isAllowedStorageUrl("https://evil.example/a.png", supa), false);
  assert.equal(safeHttpUrl("https://progden.org/demo"), "https://progden.org/demo");
  assert.equal(safeHttpUrl("javascript:void(0)"), null);
});

test("RBAC enforces all 7 roles and restricts accounts/password changes strictly to super_admin", () => {
  assert.equal(ALL_ROLES.length, 7);
  assert.equal(ASSIGNABLE_ROLES.length, 6);
  assert.equal(isAssignableRole("super_admin"), false);
  assert.equal(isAssignableRole("admin"), true);

  // Only super_admin can manage accounts & passwords
  assert.equal(canManageAccounts("super_admin"), true);
  assert.equal(canManageAccounts("admin"), false);
  assert.equal(canManageAccounts("project_handler"), false);
  assert.equal(canAccessModule("super_admin", "accounts"), true);
  assert.equal(canAccessModule("admin", "accounts"), false);

  // Admin can access all content modules + audit, not accounts
  for (const mod of ["dashboard", "projects", "leaderboard", "events", "recruitment", "shop", "audit"] as const) {
    assert.equal(canAccessModule("admin", mod), true);
  }

  // Each handler is scoped strictly to dashboard + their single module
  const pairs = [
    ["project_handler", "projects"],
    ["leaderboard_handler", "leaderboard"],
    ["events_handler", "events"],
    ["recruitment_handler", "recruitment"],
    ["shop_handler", "shop"],
  ] as const;

  for (const [role, allowedMod] of pairs) {
    assert.equal(canAccessModule(role, "dashboard"), true);
    assert.equal(canAccessModule(role, allowedMod), true);
    assert.equal(canAccessModule(role, "accounts"), false);
    assert.equal(canAccessModule(role, "audit"), false);
    for (const [, otherMod] of pairs) {
      if (otherMod !== allowedMod) {
        assert.equal(canAccessModule(role, otherMod), false);
      }
    }
  }

  assert.equal(requiredModuleForPath("/admin/accounts"), "accounts");
  assert.equal(requiredModuleForPath("/admin/audit"), "audit");
  assert.equal(requiredModuleForPath("/admin/events"), "events");
  assert.equal(requiredModuleForPath("/admin/recruitment"), "recruitment");

  // Granular 28-checkbox normalization & custom overrides
  assert.equal(ALL_PERMISSIONS.length, 28);
  assert.equal(PERMISSION_GROUPS.length, 8);
  assert.equal(normalizePermissionsForRole("super_admin", ["dashboard.view"]).length, 28);

  // Non-super_admin cannot smuggle accounts.* permissions even via custom array
  const smuggled = normalizePermissionsForRole("admin", [
    "projects.view",
    "accounts.change_password",
    "accounts.create",
  ]);
  assert.equal(smuggled.includes("accounts.change_password"), false);
  assert.equal(smuggled.includes("accounts.create"), false);

  // Custom checkbox grants recruitment.export (+ auto recruitment.view) to project_handler without recruitment.review
  const customHandler = normalizePermissionsForRole("project_handler", [
    "projects.view",
    "projects.create",
    "recruitment.export",
  ]);
  assert.equal(arePermissionsCustomized("project_handler", customHandler), true);
  assert.equal(canAccessModule("project_handler", "recruitment", customHandler), true);
  assert.equal(hasPermission("project_handler", "recruitment.export", customHandler), true);
  assert.equal(hasPermission("project_handler", "recruitment.review", customHandler), false);
  assert.equal(
    arePermissionsCustomized("project_handler", normalizePermissionsForRole("project_handler", null)),
    false
  );
});

test("Account schemas and audit sanitizer enforce password rules and strip secrets", () => {
  assert.equal(
    CreateAccountSchema.safeParse({
      fullName: "Handler One",
      email: "Handler@ProgDen.org",
      password: "strongpassword1",
      role: "events_handler",
    }).success,
    true
  );

  // super_admin cannot be assigned when creating or updating accounts
  assert.equal(
    CreateAccountSchema.safeParse({
      fullName: "Fake Owner",
      email: "owner@progden.org",
      password: "strongpassword1",
      role: "super_admin",
    }).success,
    false
  );

  assert.equal(
    UpdateRoleStatusSchema.safeParse({
      userId: "550e8400-e29b-41d4-a716-446655440000",
      role: "super_admin",
      isActive: true,
    }).success,
    false
  );

  assert.equal(
    ChangePasswordSchema.safeParse({
      userId: "550e8400-e29b-41d4-a716-446655440000",
      newPassword: "password123",
      confirmPassword: "mismatch456",
    }).success,
    false
  );

  const sanitized = sanitizeAuditDetails({
    email: "user@progden.org",
    password: "secret",
    newPassword: "secret2",
    role: "admin",
  });
  assert.deepEqual(sanitized, { email: "user@progden.org", role: "admin" });
});

test("Events schemas parse timeline years, dated milestones, links, and 5-sentence limit", () => {
  const yr = parseEventYearForm(toFormData({ year: "2026", label: "2026 Chapter" }));
  assert.deepEqual(yr, { year: 2026, label: "2026 Chapter", description: null });

  const ms = parseEventMilestoneForm(
    toFormData({
      year: "2026",
      month: "OCT",
      dateLabel: "OCT 17",
      eventType: "Hackathon",
      title: "Hackathon",
      events: "Led by Kharl P. Asuncion for I.T. Beyond Tomorrow.\nDay 2 Finals.\n",
      achievements: "1st Place Overall",
      links: "View Facebook Post | https://www.facebook.com/ccsprogrammersden/posts/123",
    })
  );
  assert.deepEqual(ms, {
    id: undefined,
    year: 2026,
    month: "OCT",
    date_label: "OCT 17",
    event_type: "Hackathon",
    title: "Hackathon",
    events: ["Led by Kharl P. Asuncion for I.T. Beyond Tomorrow.", "Day 2 Finals."],
    achievements: ["1st Place Overall"],
    links: [
      {
        label: "View Facebook Post",
        url: "https://www.facebook.com/ccsprogrammersden/posts/123",
      },
    ],
  });

  // Middle initials and dotted acronyms must not inflate sentence count
  assert.equal(countSentences("Led by Kharl P. Asuncion for I.T. Beyond Tomorrow."), 1);
  assert.equal(
    countSentences("One. Two. Three. Four. Five with John Sebastian P. Mangilin."),
    5
  );
  assert.equal(
    limitSentences("One. Two. Three. Four. Five. Six.", 5),
    "One. Two. Three. Four. Five."
  );

  // Reject >5 sentences and unsafe link schemes
  assert.throws(
    () =>
      parseEventMilestoneForm(
        toFormData({
          year: "2026",
          month: "OCT",
          events: "One. Two. Three. Four. Five. Six.",
        })
      ),
    /5 sentences or fewer/
  );
  assert.throws(
    () =>
      parseEventMilestoneForm(
        toFormData({
          year: "2026",
          month: "OCT",
          title: "Bad link",
          links: "Click | javascript:alert(1)",
        })
      ),
    /valid http\(s\) URL/
  );
  assert.throws(
    () => parseEventMilestoneForm(toFormData({ year: "2026", month: "OCT" })),
    /at least a title/
  );
});

test("buildXlsx generates valid OpenXML workbook and neutralizes formula injection", () => {
  assert.equal(sanitizeSpreadsheetText("=CMD()"), "'=CMD()");
  assert.equal(sanitizeSpreadsheetText("+SUM(A1)"), "'+SUM(A1)");
  assert.equal(sanitizeSpreadsheetText("Jane Doe"), "Jane Doe");

  const xlsx = buildXlsx(
    "Recruitment",
    [
      { header: "#", width: 6, value: (_r, i) => i + 1 },
      { header: "Name", width: 25, value: (r) => r.name },
    ],
    [{ name: "Jane Doe" }, { name: "=HYPERLINK(\"http://evil\")" }]
  );

  // PKZIP local file header magic bytes: 50 4B 03 04
  assert.equal(xlsx[0], 0x50);
  assert.equal(xlsx[1], 0x4b);
  assert.equal(xlsx[2], 0x03);
  assert.equal(xlsx[3], 0x04);
  assert.ok(xlsx.length > 500);
});

test("FileUploadSchema accepts Windows CSV MIME types and rejects Excel .xlsx files", () => {
  const stdCsv = new File(["rank,name,points\n1,Alice,100"], "board.csv", { type: "text/csv" });
  const winCsv = new File(["rank,name,points\n1,Alice,100"], "board.csv", {
    type: "application/vnd.ms-excel",
  });
  const emptyMimeCsv = new File(["rank,name,points\n1,Alice,100"], "board.CSV", { type: "" });
  const xlsxFile = new File(["binary"], "board.xlsx", {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  assert.equal(FileUploadSchema.safeParse({ file: stdCsv }).success, true);
  assert.equal(FileUploadSchema.safeParse({ file: winCsv }).success, true);
  assert.equal(FileUploadSchema.safeParse({ file: emptyMimeCsv }).success, true);
  assert.equal(FileUploadSchema.safeParse({ file: xlsxFile }).success, false);
});

test("checkRateLimitKey enforces limit per window and resets after window expires", () => {
  const key = `test-rate-limit-${Date.now()}`;
  assert.equal(checkRateLimitKey(key, 2, 1000, 100), true);
  assert.equal(checkRateLimitKey(key, 2, 1000, 200), true);
  assert.equal(checkRateLimitKey(key, 2, 1000, 300), false);
  assert.equal(checkRateLimitKey(key, 2, 1000, 1100), true);
});

test("resolveUserRoleAndPermissions fails closed on DB errors, missing rows, and inactive profiles", async () => {
  const makeSupabase = (result: { data: unknown; error: unknown }) =>
    ({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => result,
          }),
        }),
      }),
    }) as any;

  const userWithMeta = {
    id: "user-1",
    app_metadata: { role: "super_admin" },
  } as any;

  // Permission denied error mentioning admin_profiles must NOT promote to super_admin
  assert.equal(
    await resolveUserRoleAndPermissions(
      makeSupabase({ data: null, error: { code: "42501", message: "permission denied for table admin_profiles" } }),
      userWithMeta
    ),
    null
  );

  // Missing row in admin_profiles must NOT fall back to app_metadata.role or super_admin
  assert.equal(
    await resolveUserRoleAndPermissions(makeSupabase({ data: null, error: null }), userWithMeta),
    null
  );

  // Inactive profile must return null
  assert.equal(
    await resolveUserRoleAndPermissions(
      makeSupabase({ data: { role: "admin", is_active: false, permissions: null }, error: null }),
      userWithMeta
    ),
    null
  );

  // Active profile resolves role and normalized permissions
  const active = await resolveUserRoleAndPermissions(
    makeSupabase({
      data: { role: "events_handler", is_active: true, permissions: ["events.create"] },
      error: null,
    }),
    userWithMeta
  );
  assert.equal(active?.role, "events_handler");
  assert.equal(active?.permissions.includes("events.create"), true);
  assert.equal(active?.permissions.includes("events.view"), true);
  assert.equal(active?.permissions.includes("accounts.create"), false);

  // Stale JWT app_metadata.permissions must NOT override null admin_profiles.permissions
  const staleJwtUser = {
    id: "user-2",
    app_metadata: {
      role: "shop_handler",
      permissions: ["shop.view", "events.delete", "recruitment.export"],
    },
  } as any;
  const resetToDefaults = await resolveUserRoleAndPermissions(
    makeSupabase({
      data: { role: "shop_handler", is_active: true, permissions: null },
      error: null,
    }),
    staleJwtUser
  );
  assert.equal(resetToDefaults?.role, "shop_handler");
  assert.equal(resetToDefaults?.permissions.includes("events.delete"), false);
  assert.equal(resetToDefaults?.permissions.includes("recruitment.export"), false);
  assert.equal(resetToDefaults?.permissions.includes("shop.view"), true);
});
