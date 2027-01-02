import type { Metadata } from "next";
import Link from "@/components/app-link";
import { PageTransition } from "@/components/page-transition";
import { ProductGrid } from "@/components/product-card";
import { getCategories, getProducts, newArrivals, saleProducts } from "@/lib/catalog";
import { getI18n } from "@/lib/locale";
import { NEW_PATH, pageAlternates, SALE_PATH } from "@/lib/seo";

type Collection = "sale" | "new";

const pick = { sale: saleProducts, new: newArrivals };
const path = { sale: SALE_PATH, new: NEW_PATH };

export async function collectionMetadata(which: Collection): Promise<Metadata> {
  const [{ locale, t }, products] = await Promise.all([getI18n(), getProducts()]);
  const h = t.home;
  return {
    title: which === "sale" ? h.saleTitle : h.newTitle,
    description: which === "sale" ? h.saleText : h.newText,
    alternates: pageAlternates(locale, path[which]),
    // Nothing on sale now: stay out of search results until there is.
    ...(products.length > 0 && !pick[which](products).length && { robots: { index: false } }),
  };
}

/** Only the products on sale, or only the new arrivals. Opened from the slides on the home page. */
export async function CollectionPage({ which }: { which: Collection }) {
  const [{ locale, t }, categories, all] = await Promise.all([getI18n(), getCategories(), getProducts()]);
  const h = t.home;
  const products = pick[which](all);
  const title = which === "sale" ? h.saleTitle : h.newTitle;

  return (
    <PageTransition>
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <nav aria-label={t.breadcrumb} className="text-sm text-muted">
            <Link href={`/${locale}`} className="hover:text-leaf-700">{t.nav.home}</Link> <span aria-hidden="true">/</span>{" "}
            <Link href={`/${locale}/products`} className="hover:text-leaf-700">{t.nav.products}</Link> <span aria-hidden="true">/</span> {title}
          </nav>
          <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-sm text-muted">{which === "sale" ? h.saleText : h.newText}</p>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-6 lg:py-8">
        {products.length ? (
          <>
            <p className="mb-4 text-sm text-muted">{t.list.count(products.length)}</p>
            <ProductGrid products={products} categories={categories} locale={locale} t={t} />
          </>
        ) : (
          <div className="border border-dashed border-line bg-white p-10 text-center">
            <p className="font-semibold text-ink">{which === "sale" ? h.saleEmpty : t.list.noneTitle}</p>
            <Link href={`/${locale}/products`} className="mt-4 inline-block bg-leaf-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-leaf-700">{h.seeAll}</Link>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
