import type { MetadataRoute } from "next";
import { getCategories, getProducts, saleProducts } from "@/lib/catalog";
import { locales } from "@/lib/i18n";
import { categoryPath, NEW_PATH, SALE_PATH } from "@/lib/seo";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const paths = [
    "",
    "/products",
    NEW_PATH,
    ...(saleProducts(products).length ? [SALE_PATH] : []),
    "/contact",
    "/air-cargo",
    "/air-cargo/order",
    "/air-cargo/freight",
    // Only categories with something in them: empty pages do badly in search.
    ...categories.filter((c) => c.section !== "logistics" && products.some((p) => p.category_id === c.id)).map((c) => categoryPath(c.slug)),
    ...products.map((p) => `/products/${p.slug}`),
  ];

  // Each page in both languages, each pointing to its translation.
  return paths.flatMap((path) => {
    const languages = Object.fromEntries(locales.map((l) => [l, `${site.url}/${l}${path}`]));
    return locales.map((l) => ({ url: `${site.url}/${l}${path}`, alternates: { languages } }));
  });
}
