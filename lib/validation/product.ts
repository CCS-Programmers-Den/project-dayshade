export type ProductCategory = string;

export const PRODUCT_STATUSES = [
  "available",
  "preorder",
  "out_of_stock",
  "hidden",
] as const;

export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const CATEGORY_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseProductForm(formData: FormData) {
  const title = requiredText(formData, "title");
  const category = requiredText(formData, "category").toLowerCase();
  if (!CATEGORY_SLUG_REGEX.test(category) || category.length > 40) {
    throw new Error("Invalid product category");
  }

  const priceValue = optionalText(formData, "price");
  const featuredValue = optionalText(formData, "featured_order");
  const stockValue = optionalText(formData, "stock");
  const statusValue = (optionalText(formData, "status") ?? "available") as ProductStatus;
  const sizesValue = optionalText(formData, "sizes");

  const price = priceValue ? Number(priceValue) : null;
  const featured_order = featuredValue ? Number(featuredValue) : null;
  const stock = stockValue ? Number(stockValue) : 0;

  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    throw new Error("Price must be a positive number");
  }
  if (featured_order !== null && (!Number.isInteger(featured_order) || featured_order < 1)) {
    throw new Error("Featured order must be a positive whole number");
  }
  if (!Number.isInteger(stock) || stock < 0) {
    throw new Error("Stock must be a whole number of 0 or greater");
  }
  if (!(PRODUCT_STATUSES as readonly string[]).includes(statusValue)) {
    throw new Error("Invalid product status");
  }

  const sizes = sizesValue
    ? sizesValue
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20)
    : [];

  return {
    title,
    description: optionalText(formData, "description"),
    category,
    price,
    featured_order,
    stock,
    status: statusValue,
    sizes,
  };
}

export function parseShopCategoryForm(formData: FormData) {
  const name = requiredText(formData, "name");
  if (name.length > 50) throw new Error("Category name is too long");
  const rawSlug = optionalText(formData, "slug");
  const slug = (
    rawSlug ??
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
  ).toLowerCase();

  if (!CATEGORY_SLUG_REGEX.test(slug) || slug.length > 40) {
    throw new Error("Invalid category slug");
  }
  return { name, slug };
}

export function requiredText(formData: FormData, name: string) {
  const value = formData.get(name);
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${name} is required`);
  }
  return value.trim();
}

export function optionalText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
