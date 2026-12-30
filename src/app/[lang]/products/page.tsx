import type { Metadata } from "next";
import Link from "@/components/app-link";
import { Suspense, ViewTransition } from "react";
import { getI18n } from "@/lib/locale";
import { PageTransition } from "@/components/page-transition";
import { pageAlternates } from "@/lib/seo";
import { Results, ResultsFallback } from "./_components/results";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return {
    title: t.list.title,
    description: t.list.metaDescription,
    alternates: pageAlternates(locale, "/products"),
  };
}

export default async function ProductsPage(props: PageProps<"/[lang]/products">) {
  const { locale, t } = await getI18n();
  return (
    <PageTransition>
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <nav aria-label={t.breadcrumb} className="text-sm text-muted">
            <Link href={`/${locale}`} className="hover:text-leaf-700">{t.nav.home}</Link> <span aria-hidden="true">/</span> {t.list.title}
          </nav>
          <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">{t.list.title}</h1>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-6 lg:py-8">
        <Suspense
          fallback={
            <ViewTransition exit="slide-down" default="none">
              <ResultsFallback />
            </ViewTransition>
          }
        >
          <ViewTransition enter="slide-up" default="none">
            <SearchResults searchParams={props.searchParams} />
          </ViewTransition>
        </Suspense>
      </div>
    </PageTransition>
  );
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

async function SearchResults({ searchParams }: { searchParams: PageProps<"/[lang]/products">["searchParams"] }) {
  const params = await searchParams;
  return <Results categorySlug={first(params.category)} query={first(params.q)} />;
}
