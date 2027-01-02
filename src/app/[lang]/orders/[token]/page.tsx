import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "@/components/app-link";
import { PageTransition } from "@/components/page-transition";
import { PrivatePage } from "@/components/private-page";
import { WhatsAppIcon } from "@/components/icons";
import { getI18n } from "@/lib/locale";
import { getPaymentSettings } from "@/lib/payment-settings";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatPrice, whatsappLink } from "@/lib/site";
import { hasBank, hasLipa, orderReference, type OrderStatus, type PaymentSettings, type PublicOrder } from "@/lib/shop";
import type { Dictionary } from "@/lib/i18n";
import { card } from "@/components/form-ui";
import { CopyButton, PaymentReferenceForm } from "./client";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  // Private page: only someone with the link can open it, and search engines must not list it.
  // No referrer: the next website or page must not be told this address.
  return { title: t.order.metaTitle, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function OrderPage(props: PageProps<"/[lang]/orders/[token]">) {
  return (
    <PageTransition>
      <PrivatePage />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" aria-busy="true" />}>
          <OrderView params={props.params} />
        </Suspense>
      </div>
    </PageTransition>
  );
}

const UUID = /^[0-9a-f-]{36}$/;

async function OrderView({ params }: { params: PageProps<"/[lang]/orders/[token]">["params"] }) {
  const [{ token }, { locale, t }] = await Promise.all([params, getI18n()]);
  const o = t.order;

  let order: PublicOrder | null = null;
  if (UUID.test(token) && isSupabaseConfigured) {
    const { data, error } = await createPublicClient().rpc("get_shop_order", { p_token: token });
    if (error) console.error(`Could not load order: ${error.message}`);
    order = (data as PublicOrder | null) ?? null;
  }

  if (!order) {
    return (
      <div className={`${card} text-center`}>
        <h1 className="text-xl font-extrabold text-ink">{o.notFoundTitle}</h1>
        <p className="mt-2 text-muted">{o.notFoundText}</p>
        <a href={whatsappLink(t.msg.hello)} className="mt-5 inline-flex items-center gap-2 bg-leaf-600 px-5 py-3 text-sm font-bold text-white hover:bg-leaf-700">
          <WhatsAppIcon className="size-4" /> WhatsApp
        </a>
      </div>
    );
  }

  const settings = await getPaymentSettings();
  const ref = orderReference(order.id);
  const open = order.status === "awaiting_payment" || order.status === "payment_submitted";
  const placed = new Intl.DateTimeFormat(locale === "sw" ? "sw-TZ" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Dar_es_Salaam",
  }).format(new Date(order.created_at));

  return (
    <div className="space-y-5">
      <section className={card}>
        {order.status === "awaiting_payment" && <p className="mb-3 text-lg font-extrabold text-leaf-700">{o.thanks}</p>}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">{o.reference}</p>
            <h1 className="flex items-center gap-2 text-3xl font-black tracking-wide text-navy-700">
              {ref} <CopyButton value={ref} labels={o} />
            </h1>
          </div>
          <p className="text-sm text-muted">{o.placedOn} {placed}</p>
        </div>
        <StatusLine status={order.status} t={o} />
      </section>

      {open && (
        <section className={card}>
          <h2 className="text-lg font-bold text-ink">{o.payTitle}</h2>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-navy-50 p-4">
            <span className="text-sm font-semibold text-navy-800">{o.amount}</span>
            <span className="text-2xl font-black text-navy-700">{formatPrice(order.total)}</span>
          </div>
          <PaymentMethods order={order} settings={settings} t={o} />
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-ink">
            {o.useReference} <strong className="font-mono">{ref}</strong> <CopyButton value={ref} labels={o} />
          </p>

          <div className="mt-6 border-t border-line pt-5">
            <h3 className="font-bold text-ink">{o.confirmTitle}</h3>
            <p className="mb-3 text-sm text-muted">{o.confirmText}</p>
            <PaymentReferenceForm token={token} current={order.payment_reference} t={o} />
            <a
              href={whatsappLink(`${o.whatsappMessage} ${ref} (${formatPrice(order.total)}).`)}
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-leaf-700 hover:underline"
            >
              <WhatsAppIcon className="size-4" /> {o.whatsapp}
            </a>
          </div>
        </section>
      )}

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">{o.itemsTitle}</h2>
        <ul className="mt-3 divide-y divide-line">
          {order.items.map((item) => (
            <li key={item.product_id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
              <span>
                <Link href={`/${locale}/products/${item.slug}`} className="font-semibold text-ink hover:text-leaf-700">{item.name}</Link>
                <span className="block text-muted">{item.qty} × {formatPrice(item.price)}</span>
              </span>
              <span className="shrink-0 font-semibold text-ink">{formatPrice(item.price * item.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center justify-between border-t border-line pt-3">
          <span className="font-semibold text-ink">{t.checkout.total}</span>
          <span className="text-xl font-extrabold text-navy-700">{formatPrice(order.total)}</span>
        </div>
        <div className="mt-5 rounded-xl bg-paper p-4 text-sm">
          <p className="font-semibold text-ink">{o.deliveryTitle}</p>
          <p className="mt-1 text-ink">
            {order.delivery === "pickup" ? <>{o.pickupAt} {t.address}</> : <>{o.deliverTo} {order.address}</>}
          </p>
          {order.delivery === "delivery" && <p className="mt-1 text-muted">{o.deliveryCost}</p>}
        </div>
      </section>

      <p className="text-center text-sm text-muted">{o.keepLink}</p>
      <p className="text-center">
        <Link href={`/${locale}/products`} className="text-sm font-semibold text-navy-600 hover:underline">{o.continue}</Link>
      </p>
    </div>
  );
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  awaiting_payment: "bg-amber-50 text-amber-900 ring-amber-200",
  payment_submitted: "bg-navy-50 text-navy-800 ring-navy-100",
  paid: "bg-leaf-50 text-leaf-700 ring-leaf-100",
  delivered: "bg-leaf-50 text-leaf-700 ring-leaf-100",
  cancelled: "bg-red-50 text-red-800 ring-red-100",
};

function StatusLine({ status, t }: { status: OrderStatus; t: Dictionary["order"] }) {
  return (
    <div className={`mt-4 rounded-xl p-4 ring-1 ${STATUS_STYLE[status]}`}>
      <p className="font-bold">{t.status[status]}</p>
      <p className="mt-0.5 text-sm">{t.statusText[status]}</p>
    </div>
  );
}

function Detail({ label, value, copy, t }: { label: string; value: string; copy?: boolean; t: Dictionary["order"] }) {
  if (!value.trim()) return null;
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm text-muted">{label}</span>
      <span className="flex items-center gap-2 text-right font-semibold text-ink">
        <span className={copy ? "font-mono text-base" : ""}>{value}</span>
        {copy && <CopyButton value={value.replace(/\s/g, "")} labels={t} />}
      </span>
    </div>
  );
}

function PaymentMethods({ order, settings, t }: { order: PublicOrder; settings: PaymentSettings; t: Dictionary["order"] }) {
  const blocks: Record<"lipa" | "bank", ReactNode> = {
    lipa: hasLipa(settings) && (
      <div key="lipa" className="rounded-xl border border-line p-4">
        <h3 className="font-bold text-ink">{t.lipaTitle}</h3>
        {settings.lipa_note && <p className="text-sm text-muted">{settings.lipa_note}</p>}
        <div className="mt-2 divide-y divide-line">
          <Detail label={t.lipaNumber} value={settings.lipa_number} copy t={t} />
          <Detail label={t.lipaName} value={settings.lipa_name} t={t} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">{t.lipaSteps}</p>
      </div>
    ),
    bank: hasBank(settings) && (
      <div key="bank" className="rounded-xl border border-line p-4">
        <h3 className="font-bold text-ink">{t.bankTitle}</h3>
        <div className="mt-2 divide-y divide-line">
          <Detail label={t.bankName} value={settings.bank_name} t={t} />
          <Detail label={t.accountName} value={settings.bank_account_name} t={t} />
          <Detail label={t.accountNumber} value={settings.bank_account_number} copy t={t} />
          <Detail label={t.branch} value={settings.bank_branch} t={t} />
        </div>
      </div>
    ),
  };
  const chosen = order.payment_method;
  const other = chosen === "lipa" ? "bank" : "lipa";
  if (!blocks[chosen] && !blocks[other]) return <p className="mt-4 rounded-xl bg-paper p-4 text-sm text-ink">{t.noDetails}</p>;
  return (
    <div className="mt-4 space-y-3">
      {blocks[chosen] || blocks[other]}
      {blocks[chosen] && blocks[other] && (
        <details className="group">
          <summary className="cursor-pointer text-sm font-semibold text-navy-600 hover:underline">{t.otherMethod}</summary>
          <div className="mt-3">{blocks[other]}</div>
        </details>
      )}
    </div>
  );
}

