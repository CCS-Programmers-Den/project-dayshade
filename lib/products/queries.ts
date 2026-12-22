"use server";

import { createClient } from "@/utils/supabase/server";
import { getCurrentStaff, requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/roles";
import { logAudit } from "@/lib/audit";
import { uploadImage, removeImage } from "@/lib/storage";
import {
  parseProductForm,
  parseShopCategoryForm,
  requiredText,
  type ProductCategory,
  type ProductStatus,
} from "@/lib/validation/product";
import { revalidatePath } from "next/cache";

export type { ProductCategory, ProductStatus };

export interface ShopCategory {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
}

export interface Product {
  id: string;
  title: string;
  description: string | null;
  category: ProductCategory;
  price: number | null;
  image_url: string | null;
  featured_order: number | null;
  stock: number;
  status: ProductStatus;
  sizes: string[];
  created_at: string;
  updated_at: string;
}

const DEFAULT_CATEGORIES: ShopCategory[] = [
  { id: "default-shirts", slug: "shirts", name: "Shirts", sort_order: 1 },
  { id: "default-hoodies", slug: "hoodies", name: "Hoodies", sort_order: 2 },
  { id: "default-lanyards", slug: "lanyards", name: "Lanyards", sort_order: 3 },
];

export async function getShopCategories(): Promise<ShopCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error || !data || data.length === 0) {
    return DEFAULT_CATEGORIES;
  }
  return data as ShopCategory[];
}

export async function createShopCategory(
  formData: FormData
): Promise<ProductActionResult> {
  try {
    const actor = await requirePermission("shop.manage_categories");
    const { name, slug } = parseShopCategoryForm(formData);

    const { error } = await actor.supabase
      .from("shop_categories")
      .insert({ name, slug });

    if (error) {
      if (error.code === "23505") return { error: "Category slug already exists" };
      console.error("Error creating shop category:", error.message);
      return { error: "Failed to create category. Apply the SQL migration first." };
    }

    await logAudit(actor, {
      action: "shop.category_create",
      entityType: "product",
      entityId: slug,
      details: { name, slug },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to create category" };
  }
  revalidatePath("/shop");
  revalidatePath("/admin/products");
  return {};
}

export async function deleteShopCategory(slug: string): Promise<ProductActionResult> {
  try {
    const actor = await requirePermission("shop.manage_categories");
    if (!slug) return { error: "Invalid category" };

    const { count } = await actor.supabase
      .from("products")
      .select("*", { count: "exact", head: true })
      .eq("category", slug);

    if (count && count > 0) {
      return { error: `Cannot delete "${slug}" while ${count} product(s) use it.` };
    }

    const { error } = await actor.supabase
      .from("shop_categories")
      .delete()
      .eq("slug", slug);

    if (error) {
      console.error("Error deleting category:", error.message);
      return { error: "Failed to delete category" };
    }

    await logAudit(actor, {
      action: "shop.category_delete",
      entityType: "product",
      entityId: slug,
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to delete category" };
  }
  revalidatePath("/shop");
  revalidatePath("/admin/products");
  return {};
}

export async function getProducts(includeHidden = false): Promise<Product[]> {
  let allowHidden = false;
  if (includeHidden) {
    const staff = await getCurrentStaff();
    allowHidden = Boolean(
      staff && hasPermission(staff.role, "shop.view", staff.permissions)
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("featured_order", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching products:", error.message);
    throw new Error("Failed to fetch products");
  }

  const normalized: Product[] = (data ?? []).map((row: any) => ({
    ...row,
    stock: typeof row.stock === "number" ? row.stock : 0,
    status: (row.status as ProductStatus) ?? "available",
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
  }));

  return allowHidden
    ? normalized
    : normalized.filter((p) => p.status !== "hidden");
}

export type ProductActionResult = { error?: string };

export async function createProduct(formData: FormData): Promise<ProductActionResult> {
  try {
    const actor = await requirePermission("shop.create");
    const { supabase } = actor;
    const product = parseProductForm(formData);
    const image_url = await uploadImage(supabase, formData.get("image"), "products");

    let { error, data: inserted } = await supabase
      .from("products")
      .insert({ ...product, image_url })
      .select("id")
      .maybeSingle();

    // Fallback if new columns (stock/status/sizes) are not migrated yet
    if (error && error.code === "42703") {
      const { stock: _s, status: _st, sizes: _sz, ...legacyProduct } = product;
      ({ error, data: inserted } = await supabase
        .from("products")
        .insert({ ...legacyProduct, image_url })
        .select("id")
        .maybeSingle());
    }

    if (error) {
      console.error("Error creating product:", error.message);
      if (image_url) await removeImage(supabase, image_url);
      return { error: "Failed to create product" };
    }

    await logAudit(actor, {
      action: "product.create",
      entityType: "product",
      entityId: inserted?.id ?? null,
      details: {
        title: product.title,
        category: product.category,
        price: product.price,
        stock: product.stock,
        status: product.status,
      },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to create product" };
  }
  revalidatePath("/shop");
  revalidatePath("/admin/products");
  return {};
}

export async function updateProduct(formData: FormData): Promise<ProductActionResult> {
  try {
    const actor = await requirePermission("shop.edit");
    const { supabase } = actor;
    const id = requiredText(formData, "id");
    const product = parseProductForm(formData);
    const newImageUrl = await uploadImage(supabase, formData.get("image"), "products");

    const { data: existing } = await supabase
      .from("products")
      .select("image_url")
      .eq("id", id)
      .single();

    const payload = newImageUrl ? { ...product, image_url: newImageUrl } : product;
    let { error } = await supabase.from("products").update(payload).eq("id", id);

    if (error && error.code === "42703") {
      const { stock: _s, status: _st, sizes: _sz, ...legacy } = product;
      const legacyPayload = newImageUrl ? { ...legacy, image_url: newImageUrl } : legacy;
      ({ error } = await supabase.from("products").update(legacyPayload).eq("id", id));
    }

    if (error) {
      console.error("Error updating product:", error.message);
      if (newImageUrl) await removeImage(supabase, newImageUrl);
      return { error: "Failed to update product" };
    }
    if (newImageUrl && existing?.image_url) {
      await removeImage(supabase, existing.image_url);
    }

    await logAudit(actor, {
      action: "product.update",
      entityType: "product",
      entityId: id,
      details: {
        title: product.title,
        category: product.category,
        price: product.price,
        stock: product.stock,
        status: product.status,
      },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to update product" };
  }
  revalidatePath("/shop");
  revalidatePath("/admin/products");
  return {};
}

export async function deleteProduct(formData: FormData): Promise<ProductActionResult> {
  try {
    const actor = await requirePermission("shop.delete");
    const { supabase } = actor;
    const id = requiredText(formData, "id");
    const { data: existing } = await supabase
      .from("products")
      .select("title, image_url")
      .eq("id", id)
      .single();

    const { error } = await supabase.from("products").delete().eq("id", id);

    if (error) {
      console.error("Error deleting product:", error.message);
      return { error: "Failed to delete product" };
    }
    if (existing?.image_url) await removeImage(supabase, existing.image_url);

    await logAudit(actor, {
      action: "product.delete",
      entityType: "product",
      entityId: id,
      details: { title: existing?.title ?? id },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to delete product" };
  }
  revalidatePath("/shop");
  revalidatePath("/admin/products");
  return {};
}
