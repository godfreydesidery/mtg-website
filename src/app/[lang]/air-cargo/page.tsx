import type { Metadata } from "next";
import Link from "@/components/app-link";
import { getI18n } from "@/lib/locale";
import { pageAlternates } from "@/lib/seo";
import { PageTransition } from "@/components/page-transition";
import { ArrowRightIcon, BagIcon, PlaneIcon } from "@/components/icons";
import { CargoPageHeader } from "./_components/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return {
    title: t.cargo.hub.title,
    description: t.cargo.hub.metaDescription,
    alternates: pageAlternates(locale, "/air-cargo"),
  };
}

export default async function AirCargoPage() {
  const { locale, t } = await getI18n();
  const h = t.cargo.hub;
  const options = [
    { href: `/${locale}/air-cargo/order`, icon: <BagIcon className="size-7" />, ...h.order },
    { href: `/${locale}/air-cargo/freight`, icon: <PlaneIcon className="size-7" />, ...h.freight },
  ];

  return (
    <PageTransition>
      <CargoPageHeader locale={locale} t={t} title={h.title} intro={h.intro} />
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="grid gap-4 sm:grid-cols-2">
          {options.map((o) => (
            <Link
              key={o.href}
              href={o.href}
              className="group flex flex-col rounded-2xl border border-line bg-white p-5 transition hover:border-leaf-500 hover:shadow-lg hover:shadow-navy-900/5 sm:p-6"
            >
              <span className="grid size-12 place-items-center rounded-xl bg-leaf-50 text-leaf-600">{o.icon}</span>
              <h2 className="mt-4 text-lg font-extrabold text-ink">{o.title}</h2>
              <p className="mt-1 flex-1 text-sm leading-relaxed text-muted">{o.text}</p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-leaf-700">
                {o.cta} <ArrowRightIcon className="transition group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>

        <h2 className="mt-10 text-lg font-extrabold text-ink">{h.stepsTitle}</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {h.steps.map(([title, text], i) => (
            <li key={title} className="rounded-2xl border border-line bg-white p-4">
              <span className="grid size-8 place-items-center rounded-full bg-navy-700 text-sm font-bold text-white">{i + 1}</span>
              <h3 className="mt-3 font-bold text-ink">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </PageTransition>
  );
}
