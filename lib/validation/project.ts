import { z } from "zod";

const optionalUrl = (message: string) =>
  z.union([z.url({ protocol: /^https?$/, message }), z.literal("")]).optional();

const featuredOrder = z.string().refine(
  (val) => !val || (Number(val) >= 1 && Number(val) <= 3),
  { message: "Featured order must be 1, 2, or 3" }
);

/** Client form schema shared by the Add and Edit project dialogs. */
export const ProjectSchema = z.object({
  Title: z.string().min(2, { message: "Title is required" }).max(150),
  Image: z.any().optional(),
  Developers: z.string().min(2, { message: "Developers are required" }).max(500),
  Tags: z.string().min(2, { message: "Tags are required" }).max(300),
  YTLinks: optionalUrl("Enter a valid http(s) YouTube URL"),
  SiteURL: optionalUrl("Enter a valid http(s) URL"),
  PublishedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: "Date must be in YYYY-MM-DD format",
  }),
  Description: z.string().min(5, { message: "Description is required" }).max(4000),
  MonthlyShowcase: z.boolean().optional(),
  FeaturedShowcase: z.boolean().optional(),
  CurrentShowcase: z.boolean().optional(),
  FeaturedOrder: featuredOrder.optional(),
});

export type ProjectFormValues = z.infer<typeof ProjectSchema>;

const list = (value: string) =>
  value.split(",").map((v) => v.trim()).filter(Boolean);

const flag = z.string().nullish().transform((v) => v === "true");
const text = (v: string | null | undefined) => v ?? "";

const ServerProjectSchema = z.object({
  Title: z.string().trim().min(2, { message: "Title is required" }).max(150),
  Description: z.string().trim().min(5, { message: "Description is required" }).max(4000),
  Developers: z.string().trim().min(2, { message: "Developers are required" }).max(500),
  Tags: z.string().trim().min(2, { message: "Tags are required" }).max(300),
  YTLinks: optionalUrl("Enter a valid http(s) YouTube URL").nullable().transform(text),
  SiteURL: optionalUrl("Enter a valid http(s) URL").nullable().transform(text),
  PublishedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: "Date must be in YYYY-MM-DD format",
  }),
  MonthlyShowcase: flag,
  FeaturedShowcase: flag,
  CurrentShowcase: flag,
  FeaturedOrder: z
    .string()
    .nullish()
    .transform((v) => (v ? Number(v) : null))
    .refine((n) => n === null || (Number.isInteger(n) && n >= 1 && n <= 3), {
      message: "Featured order must be 1, 2, or 3",
    }),
});

/** Validates project FormData on the server and maps it to `projects` columns. Throws on invalid input. */
export function parseProjectForm(formData: FormData) {
  const get = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : "";
  };
  const parsed = ServerProjectSchema.safeParse({
    Title: get("Title"),
    Description: get("Description"),
    Developers: get("Developers"),
    Tags: get("Tags"),
    YTLinks: get("YTLinks"),
    SiteURL: get("SiteURL"),
    PublishedDate: get("PublishedDate"),
    MonthlyShowcase: get("MonthlyShowcase"),
    FeaturedShowcase: get("FeaturedShowcase"),
    CurrentShowcase: get("CurrentShowcase"),
    FeaturedOrder: get("FeaturedOrder"),
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid project");
  }
  const p = parsed.data;
  return {
    title: p.Title,
    description: p.Description,
    devs: list(p.Developers),
    tags: list(p.Tags),
    embed_link: p.YTLinks,
    site_link: p.SiteURL,
    published_date: p.PublishedDate,
    is_monthly: p.MonthlyShowcase,
    is_featured: p.FeaturedShowcase,
    is_showcase: p.CurrentShowcase,
    featured_order: p.FeaturedOrder,
  };
}
