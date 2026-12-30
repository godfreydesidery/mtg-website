import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "@/components/app-link";
import { PageTransition } from "@/components/page-transition";
import { getCategories, getProducts } from "@/lib/catalog";
import { categoryName } from "@/lib/i18n";
import { getI18n } from "@/lib/locale";
import { breadcrumbData, categoryPath, jsonLd, pageAlternates } from "@/lib/seo";
import { Results } from "../../_components/results";

type Props = PageProps<"/[lang]/products/category/[slug]">;

async function load(params: Props["params"]) {
  const [{ slug }, { locale, t }, categories] = await Promise.all([params, getI18n(), getCategories()]);
  return { locale, t, category: categories.find((c) => c.slug === slug) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ locale, t, category }, products] = await Promise.all([load(props.params), getProducts()]);
  if (!category) return { title: t.notFound.title };
  const name = categoryName(category, locale);
  // An empty category stays out of search results (unless no products could be loaded at all).
  const empty = products.length > 0 && !products.some((p) => p.category_id === category.id);
  return {
    title: t.list.categoryTitle(name),
    description: t.list.categoryIntro(name),
    alternates: pageAlternates(locale, categoryPath(category.slug)),
    ...(empty && { robots: { index: false } }),
  };
}

export default async function CategoryPage(props: Props) {
  const { locale, t, category } = await load(props.params);
  if (!category) notFound();
  if (category.section === "logistics") redirect(`/${locale}/products`); // old cargo categories are not shown
  const name = categoryName(category, locale);
  const crumbs = breadcrumbData([
    { name: t.nav.home, path: `/${locale}` },
    { name: t.nav.products, path: `/${locale}/products` },
    { name, path: `/${locale}${categoryPath(category.slug)}` },
  ]);

  return (
    <PageTransition>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(crumbs)} />
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <nav aria-label={t.breadcrumb} className="text-sm text-muted">
            <Link href={`/${locale}`} className="hover:text-leaf-700">{t.nav.home}</Link> <span aria-hidden="true">/</span>{" "}
            <Link href={`/${locale}/products`} className="hover:text-leaf-700">{t.nav.products}</Link> <span aria-hidden="true">/</span> {name}
          </nav>
          <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">{name}</h1>
          <p className="mt-2 max-w-3xl text-sm text-muted">{t.list.categoryIntro(name)}</p>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-6 lg:py-8">
        <Results categorySlug={category.slug} />
      </div>
    </PageTransition>
  );
}
