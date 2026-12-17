import type { Metadata } from "next";
import Link from "@/components/app-link";
import { getI18n } from "@/lib/locale";
import { getPaymentSettings } from "@/lib/payment-settings";
import { hasBank, hasLipa } from "@/lib/shop";
import { PageTransition } from "@/components/page-transition";
import { CartCheckout } from "./cart-checkout";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.cart.title,
    description: t.cart.metaDescription,
    robots: { index: false },
    alternates: { languages: { sw: "/sw/cart", en: "/en/cart" } },
  };
}

export default async function CartPage() {
  const [{ locale, t }, settings] = await Promise.all([getI18n(), getPaymentSettings()]);
  return (
    <PageTransition>
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6">
          <nav aria-label={t.breadcrumb} className="text-sm text-muted">
            <Link href={`/${locale}`} className="hover:text-leaf-700">{t.nav.home}</Link> <span aria-hidden="true">/</span> {t.cart.title}
          </nav>
          <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">{t.cart.title}</h1>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <CartCheckout
          locale={locale}
          t={{ cart: t.cart, checkout: t.checkout }}
          shopAddress={t.address}
          methods={{ lipa: hasLipa(settings), bank: hasBank(settings) }}
          paymentNames={{ lipa: settings.lipa_note.trim(), bank: settings.bank_name.trim() }}
        />
      </div>
    </PageTransition>
  );
}
