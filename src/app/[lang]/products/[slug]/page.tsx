import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { PageTransition } from "@/components/page-transition";
import { getCategories, getProductBySlug, getProducts, isOnSale } from "@/lib/catalog";
import { getI18n } from "@/lib/locale";
import { categoryName, productDescription } from "@/lib/i18n";
import { formatPrice, site, whatsappLink } from "@/lib/site";
import { breadcrumbData, categoryPath, jsonLd, pageAlternates } from "@/lib/seo";
import { photoUrl } from "@/lib/supabase/env";
import { ProductGrid } from "@/components/product-card";
import { PhoneIcon, WhatsAppIcon } from "@/components/icons";
import { Gallery } from "./gallery";
import { AddToCart } from "@/components/add-to-cart";

export async function generateMetadata(props: PageProps<"/[lang]/products/[slug]">): Promise<Metadata> {
  const [{ slug }, { locale, t }] = await Promise.all([props.params, getI18n()]);
  const product = await getProductBySlug(slug);
  if (!product) return { title: t.product.unavailable };

  const summary = `${formatPrice(product.price, t.callForPrice)}. ${productDescription(product, locale)}`.slice(0, 160);
  return {
    title: product.name,
    description: summary,
    alternates: pageAlternates(locale, `/products/${product.slug}`),
    openGraph: {
      title: `${product.name} | ${site.shortName}`,
      description: summary,
      images: product.images[0] ? [{ url: photoUrl(product.images[0]), alt: product.name }] : undefined,
    },
  };
}

export default async function ProductPage(props: PageProps<"/[lang]/products/[slug]">) {
  const [{ slug }, { locale, t }] = await Promise.all([props.params, getI18n()]);
  const [product, categories, products] = await Promise.all([getProductBySlug(slug), getCategories(), getProducts()]);
  if (!product) notFound();

  const category = categories.find((c) => c.id === product.category_id);
  const catName = category ? categoryName(category, locale) : "";
  const description = productDescription(product, locale);
  const related = products.filter((p) => p.id !== product.id && p.category_id === product.category_id).slice(0, 4);
  const price = formatPrice(product.price, t.callForPrice);
  const message = `${t.msg.interested} ${product.name}${product.price != null ? ` (${price})` : ""}\n${site.url}/${locale}/products/${product.slug}`;
  const p = t.product;
  const sale = isOnSale(product);
  const path = `/${locale}/products/${product.slug}`;

  // Lets Google show the price, stock and photo in search results. Google needs a
  // price for this, so "Call for price" products only get the breadcrumbs.
  const structured: object[] = [
    breadcrumbData([
      { name: t.nav.home, path: `/${locale}` },
      { name: t.nav.products, path: `/${locale}/products` },
      ...(category ? [{ name: catName, path: `/${locale}${categoryPath(category.slug)}` }] : []),
      { name: product.name, path },
    ]),
  ];
  if (product.price != null) {
    structured.push({
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      sku: product.id,
      ...(description && { description }),
      ...(catName && { category: catName }),
      image: product.images.map((image) => new URL(photoUrl(image), site.url).href),
      offers: {
        "@type": "Offer",
        url: `${site.url}${path}`,
        price: product.price,
        priceCurrency: "TZS",
        availability: `https://schema.org/${product.in_stock ? "InStock" : "OutOfStock"}`,
        seller: { "@type": "Organization", name: site.name },
      },
    });
  }

  return (
    <PageTransition>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structured)} />
      <div className="mx-auto max-w-7xl px-4 py-6 sm:py-10">
        <nav aria-label={t.breadcrumb} className="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-muted">
          <Link href={`/${locale}`} className="hover:text-ink">{t.nav.home}</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/${locale}/products`} className="hover:text-ink">{t.nav.products}</Link>
          {category && (
            <>
              <span aria-hidden="true">/</span>
              <Link href={`/${locale}${categoryPath(category.slug)}`} className="hover:text-ink">{catName}</Link>
            </>
          )}
        </nav>

        <div className="grid gap-8 bg-white p-4 ring-1 ring-line sm:p-8 md:grid-cols-2 md:gap-12">
          <Gallery images={product.images.map(photoUrl)} name={product.name} showPhotoLabel={p.showPhoto} />

          <div>
            {category && <p className="text-xs font-semibold uppercase tracking-wider text-leaf-600">{catName}</p>}
            <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">{product.name}</h1>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-3">
              {sale && <s className="text-lg text-muted">{formatPrice(product.old_price)}</s>}
              <span className={`text-3xl font-bold ${sale ? "text-red-600" : "text-navy-700"}`}>{price}</span>
              {sale && <span className="rounded bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">{t.sale}</span>}
            </p>
            <p className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${product.in_stock ? "bg-leaf-50 text-leaf-700" : "bg-navy-50 text-muted"}`}>
              <span className={`size-2 rounded-full ${product.in_stock ? "bg-leaf-500" : "bg-muted"}`} />
              {product.in_stock ? p.inStock : p.outOfStockLong}
            </p>

            {product.in_stock && product.price != null && (
              <div className="mt-6">
                <AddToCart
                  product={{ id: product.id, slug: product.slug, name: product.name, price: product.price, image: product.images[0] ?? "" }}
                  locale={locale}
                  t={t.cart}
                />
              </div>
            )}

            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <a href={whatsappLink(message)} className="inline-flex items-center justify-center gap-2 bg-leaf-600 px-6 py-3.5 font-bold text-white hover:bg-leaf-700">
                <WhatsAppIcon /> {p.order}
              </a>
              <a href={`tel:${site.phone}`} className="inline-flex items-center justify-center gap-2 border-2 border-ink bg-white px-6 py-3.5 font-bold text-ink hover:bg-ink hover:text-white">
                <PhoneIcon /> {p.call} {site.phoneDisplay}
              </a>
            </div>

            {description && (
              <div className="mt-8 border-t border-line pt-6">
                <h2 className="mb-2 font-bold text-ink">{p.about}</h2>
                <p className="whitespace-pre-line leading-relaxed text-muted">{description}</p>
              </div>
            )}
          </div>
        </div>

        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-4 text-xl font-extrabold text-ink">{p.moreIn(catName || p.thisCategory)}</h2>
            <ProductGrid products={related} categories={categories} locale={locale} t={t} />
          </section>
        )}
      </div>
    </PageTransition>
  );
}
