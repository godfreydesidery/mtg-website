import type { Metadata } from "next";
import { getI18n } from "@/lib/locale";
import { pageAlternates } from "@/lib/seo";
import { PageTransition } from "@/components/page-transition";
import { CargoPageHeader } from "../_components/page-header";
import { OrderForm } from "../_components/order-form";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return {
    title: t.cargo.order.title,
    description: t.cargo.order.metaDescription,
    alternates: pageAlternates(locale, "/air-cargo/order"),
  };
}

export default async function AirCargoOrderPage() {
  const { locale, t } = await getI18n();
  return (
    <PageTransition>
      <CargoPageHeader locale={locale} t={t} title={t.cargo.order.title} intro={t.cargo.order.intro} parent />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
        <OrderForm locale={locale} t={t.cargo} />
      </div>
    </PageTransition>
  );
}
