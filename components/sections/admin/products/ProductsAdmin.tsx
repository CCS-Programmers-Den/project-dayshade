"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  createProduct,
  createShopCategory,
  deleteProduct,
  deleteShopCategory,
  type Product,
  type ProductStatus,
  type ShopCategory,
  updateProduct,
} from "@/lib/products/queries";

const STATUS_LABELS: Record<ProductStatus, string> = {
  available: "Available",
  preorder: "Pre-order",
  out_of_stock: "Out of Stock",
  hidden: "Hidden (Draft)",
};

type ProductForm = {
  title: string;
  description: string;
  category: string;
  price: string;
  stock: string;
  status: ProductStatus;
  sizes: string;
  featured_order: string;
};

export default function ProductsAdmin({
  products,
  categories,
}: {
  products: Product[];
  categories: ShopCategory[];
}) {
  const defaultCategory = categories[0]?.slug ?? "shirts";
  const emptyForm: ProductForm = {
    title: "",
    description: "",
    category: defaultCategory,
    price: "",
    stock: "0",
    status: "available",
    sizes: "",
    featured_order: "",
  };

  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const updateField = (name: keyof ProductForm, value: string) =>
    setForm((current) => ({ ...current, [name]: value }));

  const resetForm = () => {
    setEditingId(null);
    setCurrentImage(null);
    setForm(emptyForm);
    setFileInputKey((key) => key + 1);
  };

  const edit = (product: Product) => {
    setEditingId(product.id);
    setCurrentImage(product.image_url);
    setFileInputKey((key) => key + 1);
    setForm({
      title: product.title,
      description: product.description ?? "",
      category: product.category,
      price: product.price?.toString() ?? "",
      stock: String(product.stock ?? 0),
      status: product.status ?? "available",
      sizes: (product.sizes ?? []).join(", "),
      featured_order: product.featured_order?.toString() ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (editingId) data.set("id", editingId);

    startTransition(async () => {
      const result = editingId ? await updateProduct(data) : await createProduct(data);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(editingId ? "Product updated" : "Product created");
      resetForm();
      router.refresh();
    });
  };

  const remove = (id: string) => {
    if (!window.confirm("Delete this product?")) return;
    const data = new FormData();
    data.set("id", id);
    startTransition(async () => {
      const result = await deleteProduct(data);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Product deleted");
      if (id === editingId) resetForm();
      router.refresh();
    });
  };

  const handleAddCategory = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fd = new FormData();
    fd.set("name", newCategoryName);
    startTransition(async () => {
      const res = await createShopCategory(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Added category "${newCategoryName}"`);
      setNewCategoryName("");
      router.refresh();
    });
  };

  const categoryOptions = Array.from(
    new Map(
      [
        ...categories.map((c) => [c.slug, c.name] as const),
        ...products.map((p) => [p.category, p.category] as const),
      ].filter(([slug]) => Boolean(slug))
    ).entries()
  );

  return (
    <section className="space-y-8 p-6">
      <header>
        <h1 className="text-3xl font-bold text-primary">Shop Products</h1>
        <p className="text-sm text-muted-foreground">
          Manage merchandise categories, stock, sizes/variants, and availability on the Shop page.
        </p>
      </header>

      {/* Dynamic Categories Bar */}
      <div className="max-w-3xl space-y-3 rounded-xl border bg-card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Categories
        </h2>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Badge key={c.slug} variant="outline" className="flex items-center gap-1.5 py-1">
              <span>{c.name}</span>
              <span className="font-mono text-[10px] text-muted-foreground">({c.slug})</span>
              {!c.id.startsWith("default-") && (
                <button
                  type="button"
                  aria-label={`Remove ${c.name}`}
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await deleteShopCategory(c.slug);
                      if (res.error) toast.error(res.error);
                      else {
                        toast.success(`Removed ${c.name}`);
                        router.refresh();
                      }
                    })
                  }
                  className="ml-0.5 text-muted-foreground hover:text-destructive"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
        <form onSubmit={handleAddCategory} className="flex gap-2">
          <Input
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="New category (e.g., Stickers, Tote Bags)"
            className="max-w-xs"
            required
          />
          <Button type="submit" variant="outline" size="sm" disabled={isPending}>
            Add Category
          </Button>
        </form>
      </div>

      <form onSubmit={submit} className="grid max-w-3xl gap-4 rounded-xl border bg-card p-6">
        <h2 className="text-xl font-semibold">{editingId ? "Edit product" : "Add product"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="p-title">Title</Label>
            <Input
              id="p-title"
              name="title"
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              placeholder="Product title"
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-cat">Category</Label>
            <select
              id="p-cat"
              name="category"
              value={form.category}
              onChange={(e) => updateField("category", e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {categoryOptions.map(([slug, label]) => (
                <option key={slug} value={slug}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="p-desc">Description</Label>
          <Textarea
            id="p-desc"
            name="description"
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Description"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="p-price">Price (PHP)</Label>
            <Input
              id="p-price"
              name="price"
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(e) => updateField("price", e.target.value)}
              placeholder="e.g., 450"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-stock">Stock Qty</Label>
            <Input
              id="p-stock"
              name="stock"
              type="number"
              min="0"
              step="1"
              value={form.stock}
              onChange={(e) => updateField("stock", e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-status">Status</Label>
            <select
              id="p-status"
              name="status"
              value={form.status}
              onChange={(e) => updateField("status", e.target.value as ProductStatus)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {(Object.keys(STATUS_LABELS) as ProductStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-feat">Featured Order</Label>
            <Input
              id="p-feat"
              name="featured_order"
              type="number"
              min="1"
              step="1"
              value={form.featured_order}
              onChange={(e) => updateField("featured_order", e.target.value)}
              placeholder="Optional"
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="p-sizes">Sizes / Variants (comma-separated, optional)</Label>
          <Input
            id="p-sizes"
            name="sizes"
            value={form.sizes}
            onChange={(e) => updateField("sizes", e.target.value)}
            placeholder="e.g., XS, S, M, L, XL"
          />
        </div>

        <div className="grid gap-2">
          {currentImage && (
            <Image
              src={currentImage}
              alt="Current product image"
              width={640}
              height={360}
              className="aspect-video w-full max-w-xs rounded-md object-cover"
            />
          )}
          <Input
            key={fileInputKey}
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
          />
          <p className="text-xs text-muted-foreground">
            {currentImage
              ? "Choose a new PNG/JPEG/WebP image to replace the current one (max 5MB)."
              : "Product image (PNG/JPEG/WebP, max 5MB)."}
          </p>
        </div>

        <div className="flex gap-3">
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving..." : editingId ? "Update product" : "Add product"}
          </Button>
          {editingId && (
            <Button type="button" variant="outline" onClick={resetForm}>
              Cancel
            </Button>
          )}
        </div>
      </form>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {products.map((product) => (
          <article key={product.id} className="rounded-xl border bg-card p-4">
            {product.image_url && (
              <Image
                src={product.image_url}
                alt=""
                width={640}
                height={360}
                className="mb-4 aspect-video w-full rounded-md object-cover"
              />
            )}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{product.title}</h2>
                <Badge variant="outline" className="text-[11px]">
                  {STATUS_LABELS[product.status] ?? product.status}
                </Badge>
              </div>
              <p className="text-sm capitalize text-muted-foreground">
                {product.category}
                {product.price !== null ? ` · ₱${product.price}` : ""}
                {` · Stock: ${product.stock}`}
              </p>
              {product.sizes?.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Sizes: {product.sizes.join(", ")}
                </p>
              )}
              {product.description && <p className="text-sm">{product.description}</p>}
            </div>
            <div className="mt-4 flex gap-2">
              <Button type="button" variant="outline" onClick={() => edit(product)}>
                Edit
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => remove(product.id)}
                disabled={isPending}
              >
                Delete
              </Button>
            </div>
          </article>
        ))}
        {products.length === 0 && <p className="text-muted-foreground">No products yet.</p>}
      </div>
    </section>
  );
}
