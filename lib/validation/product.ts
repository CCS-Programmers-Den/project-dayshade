export type ProductCategory = "shirts" | "hoodies" | "lanyards";

export function parseProductForm(formData: FormData) {
  const title = requiredText(formData, "title");
  const category = requiredText(formData, "category") as ProductCategory;
  if (!["shirts", "hoodies", "lanyards"].includes(category)) {
    throw new Error("Invalid product category");
  }

  const priceValue = optionalText(formData, "price");
  const featuredValue = optionalText(formData, "featured_order");
  const price = priceValue ? Number(priceValue) : null;
  const featured_order = featuredValue ? Number(featuredValue) : null;

  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    throw new Error("Price must be a positive number");
  }
  if (featured_order !== null && (!Number.isInteger(featured_order) || featured_order < 1)) {
    throw new Error("Featured order must be a positive whole number");
  }

  return {
    title,
    description: optionalText(formData, "description"),
    category,
    price,
    featured_order,
  };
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
