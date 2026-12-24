import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/auth";
import { canAccessModule } from "@/lib/roles";
import { getProducts, getShopCategories } from "@/lib/products/queries";
import ProductsAdmin from "@/components/sections/admin/products/ProductsAdmin";

export default async function ProductsPage() {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login");
  if (!canAccessModule(staff.role, "shop", staff.permissions)) redirect("/admin");

  const [products, categories] = await Promise.all([
    getProducts(true),
    getShopCategories(),
  ]);

  return <ProductsAdmin products={products} categories={categories} />;
}
