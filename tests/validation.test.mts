import test from "node:test";
import assert from "node:assert/strict";
import { LeaderboardEntrySchema } from "../lib/validation/leaderboard-entries.ts";
import { parseProductForm } from "../lib/validation/product.ts";
import { extractYouTubeId, getProjectImageUrl } from "../lib/projects/utils.ts";
import { MemberSchema } from "../lib/validation/member.ts";
import { parseProjectForm } from "../lib/validation/project.ts";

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

test("MemberSchema enforces TSU email, student number, and team selection", () => {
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
  assert.equal(MemberSchema.safeParse({ ...base, studentEmail: "j.doe@gmail.com" }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, studentNumber: "12345" }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, studentNumber: "202500000a" }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, team: [] }).success, false);
  assert.equal(MemberSchema.safeParse({ ...base, team: ["UNKNOWN"] }).success, false);
});

test("parseProjectForm parses valid project FormData and rejects malformed input", () => {
  const parsed = parseProjectForm(
    toFormData({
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
    })
  );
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
  assert.throws(
    () =>
      parseProjectForm(
        toFormData({
          Title: "Dayshade",
          Description: "Org website",
          Developers: "Alice",
          Tags: "Web",
          PublishedDate: "2026-12-10",
          FeaturedOrder: "4",
        })
      ),
    /Featured order must be 1, 2, or 3/
  );
});
