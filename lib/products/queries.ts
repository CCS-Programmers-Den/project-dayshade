"use server";

import { createClient } from "@/utils/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { uploadImage, removeImage } from "@/lib/storage";
import { parseProductForm, requiredText, type ProductCategory } from "@/lib/validation/product";
import { revalidatePath } from "next/cache";

export type { ProductCategory };

export interface Product {
  id: string;
  title: string;
  description: string | null;
  category: ProductCategory;
  price: number | null;
  image_url: string | null;
  featured_order: number | null;
  created_at: string;
  updated_at: string;
}

export async function getProducts(): Promise<Product[]> {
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
  return data ?? [];
}

export type ProductActionResult = { error?: string };

export async function createProduct(formData: FormData): Promise<ProductActionResult> {
  try {
    const supabase = await requireAdmin();
    const product = parseProductForm(formData);
    const image_url = await uploadImage(supabase, formData.get("image"), "products");
    const { error } = await supabase.from("products").insert({ ...product, image_url });

    if (error) {
      console.error("Error creating product:", error.message);
      if (image_url) await removeImage(supabase, image_url);
      return { error: "Failed to create product" };
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to create product" };
  }
  revalidatePath("/shop");
  revalidatePath("/admin/products");
  return {};
}

export async function updateProduct(formData: FormData): Promise<ProductActionResult> {
  try {
    const supabase = await requireAdmin();
    const id = requiredText(formData, "id");
    const product = parseProductForm(formData);
    const newImageUrl = await uploadImage(supabase, formData.get("image"), "products");

    const { data: existing } = await supabase
      .from("products")
      .select("image_url")
      .eq("id", id)
      .single();

    const { error } = await supabase
      .from("products")
      .update(newImageUrl ? { ...product, image_url: newImageUrl } : product)
      .eq("id", id);

    if (error) {
      console.error("Error updating product:", error.message);
      if (newImageUrl) await removeImage(supabase, newImageUrl);
      return { error: "Failed to update product" };
    }
    if (newImageUrl && existing?.image_url) {
      await removeImage(supabase, existing.image_url);
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to update product" };
  }
  revalidatePath("/shop");
  revalidatePath("/admin/products");
  return {};
}

export async function deleteProduct(formData: FormData): Promise<ProductActionResult> {
  try {
    const supabase = await requireAdmin();
    const id = requiredText(formData, "id");
    const { data: existing } = await supabase
      .from("products")
      .select("image_url")
      .eq("id", id)
      .single();

    const { error } = await supabase.from("products").delete().eq("id", id);

    if (error) {
      console.error("Error deleting product:", error.message);
      return { error: "Failed to delete product" };
    }
    if (existing?.image_url) await removeImage(supabase, existing.image_url);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to delete product" };
  }
  revalidatePath("/shop");
  revalidatePath("/admin/products");
  return {};
}
