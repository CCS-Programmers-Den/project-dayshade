import test from "node:test";
import assert from "node:assert/strict";
import { LeaderboardEntrySchema } from "../lib/validation/leaderboard-entries.ts";
import { parseProductForm } from "../lib/validation/product.ts";
import { extractYouTubeId, getProjectImageUrl } from "../lib/projects/utils.ts";
import { MemberSchema } from "../lib/validation/member.ts";
import { parseProjectForm } from "../lib/validation/project.ts";
import { detectRasterImageType, isAllowedStorageUrl } from "../lib/storage.ts";
import { isAdminUser } from "../lib/admin-check.ts";
import { safeHttpUrl } from "../lib/utils.ts";

function toFormData(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

test("LeaderboardEntrySchema accepts valid rows and rejects invalid ones", () => {
  const ok = LeaderboardEntrySchema.safeParse({ name: "Alice", points: "120", rank: "1" });
  assert.equal(ok.success, true);
  assert.deepEqual(ok.data, { name: "Alice", points: 120, rank: 1 });

  assert.equal(LeaderboardEntrySchema.safeParse({ name: "", points: 10, rank: 1 }).success, false);
  assert.equal(LeaderboardEntrySchema.safeParse({ name: "x".repeat(101), points: 10, rank: 1 }).success, false);
  assert.equal(LeaderboardEntrySchema.safeParse({ name: "Bob", points: -5, rank: 1 }).success, false);
  assert.equal(LeaderboardEntrySchema.safeParse({ name: "Bob", points: 10, rank: 0 }).success, false);
  assert.equal(LeaderboardEntrySchema.safeParse({ name: "Bob", points: 1.5, rank: 1 }).success, false);
});

test("parseProductForm validates required fields, category, price, and featured_order", () => {
  const valid = parseProductForm(
    toFormData({
      title: "  PD Hoodie  ",
      category: "hoodies",
      price: "499.5",
      featured_order: "2",
      description: "Comfy",
    })
  );
  assert.deepEqual(valid, {
    title: "PD Hoodie",
    description: "Comfy",
    category: "hoodies",
    price: 499.5,
    featured_order: 2,
  });

  const minimal = parseProductForm(toFormData({ title: "Lanyard", category: "lanyards" }));
  assert.equal(minimal.price, null);
  assert.equal(minimal.featured_order, null);
  assert.equal(minimal.description, null);

  assert.throws(() => parseProductForm(toFormData({ title: "", category: "shirts" })), /title is required/);
  assert.throws(() => parseProductForm(toFormData({ title: "Mug", category: "mugs" })), /Invalid product category/);
  assert.throws(() => parseProductForm(toFormData({ title: "Tee", category: "shirts", price: "-1" })), /positive number/);
  assert.throws(() => parseProductForm(toFormData({ title: "Tee", category: "shirts", featured_order: "0" })), /whole number/);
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
  assert.equal(MemberSchema.safeParse({ ...base, studentNumber: "202500000a" }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, team: [] }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, team: ["UNKNOWN"] }).success, false);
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
  assert.deepEqual(parsed, {
    title: "Dayshade",
    description: "Org website and admin dashboard",
    devs: ["Alice", "Bob"],
    tags: ["Next.js", "Supabase"],
    embed_link: "",
    site_link: "https://progden.org",
    published_date: "2026-12-10",
    is_monthly: false,
    is_featured: true,
    is_showcase: true,
    featured_order: 1,
  });

  assert.throws(() => parseProjectForm(new FormData()), /Title is required/);
  assert.throws(() => parseProjectForm(toFormData({ ...base, FeaturedOrder: "4" })), /Featured order must be 1, 2, or 3/);
  assert.throws(() => parseProjectForm(toFormData({ ...base, SiteURL: "javascript:void(0)" })), /http\(s\) URL/);
  assert.throws(() => parseProjectForm(toFormData({ ...base, YTLinks: "data:text/html,x" })), /http\(s\) YouTube URL/);
});

test("detectRasterImageType and isAllowedStorageUrl block SVG/HTML uploads and external image URLs", () => {
  assert.deepEqual(
    detectRasterImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    { mime: "image/png", ext: "png" }
  );
  assert.deepEqual(detectRasterImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), {
    mime: "image/jpeg",
    ext: "jpg",
  });
  assert.deepEqual(
    detectRasterImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])),
    { mime: "image/webp", ext: "webp" }
  );
  assert.equal(detectRasterImageType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'>")), null);
  assert.equal(detectRasterImageType(new TextEncoder().encode("<!DOCTYPE html>")), null);

  const supa = "https://egnxpwlgexlmbbmyinii.supabase.co";
  assert.equal(isAllowedStorageUrl(`${supa}/storage/v1/object/public/projects-image/projects/a.png`, supa), true);
  assert.equal(isAllowedStorageUrl(`${supa}/storage/v1/object/public/projects-image/../other/a.png`, supa), false);
  assert.equal(isAllowedStorageUrl("https://evil.example/storage/v1/object/public/projects-image/a.png", supa), false);
});

test("isAdminUser and safeHttpUrl enforce admin allowlist and http(s) URLs", () => {
  assert.equal(isAdminUser(null, "admin@tsu.edu.ph"), false);
  assert.equal(isAdminUser({ email: "Admin@tsu.edu.ph" } as any, "admin@tsu.edu.ph, lead@tsu.edu.ph"), true);
  assert.equal(isAdminUser({ email: "intruder@tsu.edu.ph" } as any, "admin@tsu.edu.ph"), false);
  assert.equal(isAdminUser({ email: "any@tsu.edu.ph", app_metadata: { role: "admin" } } as any, "admin@tsu.edu.ph"), true);
  assert.equal(isAdminUser({ email: "legacy@tsu.edu.ph" } as any, ""), true);

  assert.equal(safeHttpUrl("https://progden.org/demo"), "https://progden.org/demo");
  assert.equal(safeHttpUrl("javascript:void(0)"), null);
  assert.equal(safeHttpUrl("data:text/html,hi"), null);
  assert.equal(safeHttpUrl(""), null);
});
