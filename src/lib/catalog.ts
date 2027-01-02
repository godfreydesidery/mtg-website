import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "./supabase/public";
import { isSupabaseConfigured } from "./supabase/env";
import { previewCategories, previewProducts } from "./preview-data";
import { CATEGORY_COLUMNS, PRODUCT_COLUMNS, type Category, type Product } from "./types";

// Public catalogue reads. Results are cached and refreshed immediately when the
// admin saves a change (the admin actions call updateTag("products"/"categories")).
// Until Supabase is connected, sample data is shown so the design can be previewed.

/** True while the site shows sample data (Supabase not connected yet). */
export const isPreview = !isSupabaseConfigured;

// If the database can't be read (paused project, tables missing, network error),
// the shop shows an empty list instead of crashing, so a deploy can still finish.
// The empty result is kept for about a minute ("minutes" profile), not the usual
// hour, so the site picks up the real data again soon. The error is logged and
// /api/keepalive still reports it.
function loadFailed(what: string, message: string): [] {
  console.error(`Could not load ${what}: ${message}`);
  cacheLife("minutes");
  return [];
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag("categories");
  if (isPreview) {
    cacheLife("hours");
    return previewCategories;
  }

  const { data, error } = await createPublicClient()
    .from("categories")
    .select(CATEGORY_COLUMNS)
    .order("name");
  if (error) return loadFailed("categories", error.message);
  cacheLife("hours");
  return data;
}

/** How long a product counts as a "New arrival" (badge on its card, home page section). */
export const NEW_PRODUCT_DAYS = 30;

/** Marks the products added in the last NEW_PRODUCT_DAYS days. */
function markNew(products: Product[]): Product[] {
  const since = Date.now() - NEW_PRODUCT_DAYS * 24 * 60 * 60 * 1000;
  return products.map((p) => ({ ...p, is_new: new Date(p.created_at).getTime() >= since }));
}

/** All products shown on the website, newest first. Kept at most an hour, so "new" badges expire on time. */
export async function getProducts(): Promise<Product[]> {
  "use cache";
  cacheTag("products");
  if (isPreview) {
    cacheLife("hours");
    return markNew(previewProducts);
  }

  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("is_visible", true)
    .order("created_at", { ascending: false });
  if (error) return loadFailed("products", error.message);
  cacheLife("hours");
  return markNew(data as Product[]);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const products = await getProducts();
  return products.find((p) => p.slug === slug) ?? null;
}

export function isOnSale(p: Pick<Product, "price" | "old_price">) {
  return p.price != null && p.old_price != null && p.old_price > p.price;
}

/** How much cheaper a product on sale is, in whole percent (e.g. 25). */
export function salePercent(p: Pick<Product, "price" | "old_price">) {
  return isOnSale(p) ? Math.round((1 - p.price! / p.old_price!) * 100) : 0;
}

/** Products on sale, biggest discount first. */
export const saleProducts = (products: Product[]) => products.filter(isOnSale).sort((a, b) => salePercent(b) - salePercent(a));

/** Products added lately, newest first, at most MAX_NEW_ARRIVALS. If nothing was added lately: the newest NEWEST_SHOWN. */
export function newArrivals(products: Product[]) {
  const recent = products.filter((p) => p.is_new);
  return recent.length ? recent.slice(0, MAX_NEW_ARRIVALS) : products.slice(0, NEWEST_SHOWN);
}
// Hundreds of products can be added in one month; a longer page is slow on phones.
const MAX_NEW_ARRIVALS = 48;
const NEWEST_SHOWN = 12;
