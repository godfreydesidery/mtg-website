// Helpers for what search engines read: page addresses and structured data.
import type { Metadata } from "next";
import { defaultLocale, type Locale } from "./i18n";
import { site } from "./site";

/** A page's main address plus its translations. `path` comes after /en or /sw, e.g. "/products". */
export function pageAlternates(locale: Locale, path: string): Metadata["alternates"] {
  return {
    canonical: `/${locale}${path}`,
    languages: { en: `/en${path}`, sw: `/sw${path}`, "x-default": `/${defaultLocale}${path}` },
  };
}

/** Where a category's page lives (after /en or /sw). */
export const categoryPath = (slug: string) => `/products/category/${slug}`;

/** The pages with only the products on sale, and only the new arrivals (after /en or /sw). */
export const SALE_PATH = "/products/sale";
export const NEW_PATH = "/products/new";

/** Breadcrumbs for search results. Paths come after the website's address, e.g. "/en/products". */
export function breadcrumbData(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: `${site.url}${item.path}` })),
  };
}

/** JSON for a <script> tag. "<" is escaped so a product's text can't end the script early. */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
