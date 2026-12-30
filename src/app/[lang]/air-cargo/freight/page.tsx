import type { Metadata } from "next";
import { getI18n } from "@/lib/locale";
import { pageAlternates } from "@/lib/seo";
import { PageTransition } from "@/components/page-transition";
import { CargoPageHeader } from "../_components/page-header";
import { FreightForm } from "../_components/freight-form";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return {
    title: t.cargo.freight.title,
    description: t.cargo.freight.metaDescription,
    alternates: pageAlternates(locale, "/air-cargo/freight"),
  };
}

export default async function AirCargoFreightPage() {
  const { locale, t } = await getI18n();
  return (
    <PageTransition>
      <CargoPageHeader locale={locale} t={t} title={t.cargo.freight.title} intro={t.cargo.freight.intro} parent />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
        <FreightForm locale={locale} t={t.cargo} />
      </div>
    </PageTransition>
  );
}
