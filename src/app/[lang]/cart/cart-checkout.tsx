"use client";

import { startTransition, useActionState, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Link from "@/components/app-link";
import { Spinner } from "@/components/spinner";
import { QtyStepper } from "@/components/qty-stepper";
import { card, fieldLabel, hint, input, primaryButton } from "@/components/form-ui";
import { cart, useCart, type CartLine } from "@/lib/cart-store";
import { formatPrice } from "@/lib/site";
import { photoUrl } from "@/lib/supabase/env";
import type { CheckoutError } from "@/lib/shop";
import type { Dictionary, Locale } from "@/lib/i18n";
import { getCartInfo, placeOrder, type CartInfo } from "./actions";

type Text = { cart: Dictionary["cart"]; checkout: Dictionary["checkout"] };

const FIELD_FOR_ERROR: Partial<Record<CheckoutError, string>> = { name: "name", phone: "phone", email: "email", address: "address", notes: "notes" };

// False on the server and the first paint, true once the browser has the cart.
const subscribeNothing = () => () => {};
const useHydrated = () => useSyncExternalStore(subscribeNothing, () => true, () => false);

/** The cart and, below it, the checkout form. */
export function CartCheckout({
  locale,
  t,
  shopAddress,
  methods,
  paymentNames,
}: {
  locale: Locale;
  t: Text;
  shopAddress: string;
  /** Which payment methods MTG has filled in. If neither, both are offered and details are sent later. */
  methods: { lipa: boolean; bank: boolean };
  /** The networks and the bank from /admin/settings, e.g. "Mixx by Yas" and "CRDB Bank", so customers see who they pay. */
  paymentNames: { lipa: string; bank: string };
}) {
  const c = t.cart;
  const hydrated = useHydrated();
  const lines = useCart();
  const [info, setInfo] = useState<CartInfo | null>(null);

  // Check current prices and stock whenever the set of products changes.
  const idsKey = lines.map((l) => l.id).sort().join(",");
  useEffect(() => {
    if (!idsKey) return;
    let cancelled = false;
    getCartInfo(idsKey.split(",")).then((fresh) => {
      if (cancelled) return;
      setInfo(fresh);
      const updates = new Map<string, Pick<CartLine, "slug" | "name" | "price" | "image">>();
      for (const [id, p] of Object.entries(fresh)) if (p.price != null) updates.set(id, { slug: p.slug, name: p.name, price: p.price, image: p.image });
      cart.refresh(updates);
    });
    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  const isAvailable = (id: string) => !info || Boolean(info[id]?.available);
  const available = lines.filter((l) => isAvailable(l.id));
  const blocked = lines.some((l) => !isAvailable(l.id));
  const total = available.reduce((n, l) => n + l.price * l.qty, 0);
  const checking = Boolean(idsKey) && !info;

  if (!hydrated) return <div className="h-64 animate-pulse rounded-2xl bg-white" aria-busy="true" />;

  if (lines.length === 0) {
    return (
      <div className={`${card} text-center`}>
        <p className="text-lg font-bold text-ink">{c.empty}</p>
        <p className="mt-1 text-sm text-muted">{c.emptyText}</p>
        <Link href={`/${locale}/products`} className="mt-5 inline-block bg-leaf-600 px-5 py-3 text-sm font-bold text-white hover:bg-leaf-700">
          {c.browse}
        </Link>
        <p className="mt-4 text-xs text-muted">{c.callForPriceNote}</p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
      <section className={card} aria-labelledby="cart-heading">
        <h2 id="cart-heading" className="sr-only">{c.title}</h2>
        <ul className="divide-y divide-line">
          {lines.map((line) => {
            const ok = isAvailable(line.id);
            return (
              <li key={line.id} className={`flex gap-3 py-4 first:pt-0 last:pb-0 ${ok ? "" : "opacity-70"}`}>
                <Link href={`/${locale}/products/${line.slug}`} className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-line bg-white">
                  {line.image && <Image src={photoUrl(line.image)} alt="" fill sizes="80px" className="object-contain p-1" />}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={`/${locale}/products/${line.slug}`} className="font-semibold text-ink hover:text-leaf-700">{line.name}</Link>
                  <p className="text-sm text-muted">{formatPrice(line.price)} {c.each}</p>
                  {ok ? (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <QtyStepper size="sm" value={line.qty} onChange={(q) => cart.setQty(line.id, q)} labels={c} />
                      <span className="font-bold text-ink">{formatPrice(line.price * line.qty)}</span>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm font-semibold text-red-700">{c.unavailable}</p>
                  )}
                  <button type="button" onClick={() => cart.remove(line.id)} className="mt-2 text-sm font-semibold text-red-700 hover:underline">
                    {c.remove}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <span className="font-semibold text-ink">{c.subtotal}</span>
          <span className="text-xl font-extrabold text-navy-700">{checking ? <span className="text-sm font-medium text-muted">{c.checking}</span> : formatPrice(total)}</span>
        </div>
      </section>

      <Checkout
        locale={locale}
        t={t.checkout}
        shopAddress={shopAddress}
        methods={methods}
        paymentNames={paymentNames}
        lines={available}
        total={total}
        disabled={blocked || checking || available.length === 0}
      />
    </div>
  );
}

function Checkout({
  locale,
  t,
  shopAddress,
  methods,
  paymentNames,
  lines,
  total,
  disabled,
}: {
  locale: Locale;
  t: Dictionary["checkout"];
  shopAddress: string;
  methods: { lipa: boolean; bank: boolean };
  paymentNames: { lipa: string; bank: string };
  lines: CartLine[];
  total: number;
  disabled: boolean;
}) {
  const router = useRouter();
  const [state, action, placing] = useActionState(placeOrder, undefined);
  const [delivery, setDelivery] = useState<"pickup" | "delivery">("pickup");
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  // Offer only the methods MTG has filled in; if none yet, offer both (details follow by email).
  const offered = useMemo(() => {
    const list = (["lipa", "bank"] as const).filter((m) => methods[m]);
    return list.length ? list : (["lipa", "bank"] as const);
  }, [methods]);

  useEffect(() => {
    if (state?.ok) {
      cart.clear();
      router.push(`/${locale}/orders/${state.token}`);
    } else if (state?.error) {
      const field = FIELD_FOR_ERROR[state.error];
      const target = field ? formRef.current?.elements.namedItem(field) : null;
      if (target instanceof HTMLElement) target.focus();
      else errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [state, locale, router]);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    // Sent by hand (not <form action>) so a failed attempt keeps everything typed in.
    event.preventDefault();
    if (disabled || placing) return;
    const formData = new FormData(event.currentTarget);
    formData.set("items", JSON.stringify(lines.map((l) => ({ product_id: l.id, qty: l.qty }))));
    formData.set("locale", locale);
    startTransition(() => action(formData));
  }

  const star = <span className="text-red-700" title={t.required}>*<span className="sr-only"> ({t.required})</span></span>;
  const option = (checked: boolean) =>
    `flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${checked ? "border-leaf-500 bg-leaf-50" : "border-line bg-white hover:border-leaf-500"}`;
  const busy = placing || Boolean(state?.ok);

  return (
    <form ref={formRef} onSubmit={onSubmit} className={`${card} space-y-5 lg:sticky lg:top-4`}>
      <h2 className="text-lg font-bold text-ink">{t.title}</h2>

      <fieldset className="space-y-3">
        <legend className="mb-2 font-semibold text-ink">{t.detailsTitle}</legend>
        <label className="block">
          <span className={fieldLabel}>{t.name} {star}</span>
          <input name="name" required minLength={2} maxLength={120} autoComplete="name" className={input} />
        </label>
        <label className="block">
          <span className={fieldLabel}>{t.phone} {star}</span>
          <input name="phone" type="tel" required inputMode="tel" autoComplete="tel" pattern="\+?[0-9\s\(\)\-]{7,20}" placeholder={t.phonePlaceholder} className={input} />
        </label>
        <label className="block">
          <span className={fieldLabel}>{t.email} {star}</span>
          <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder={t.emailPlaceholder} className={input} />
          <span className={hint}>{t.emailHint}</span>
        </label>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold text-ink">{t.deliveryTitle}</legend>
        <label className={option(delivery === "pickup")}>
          <input type="radio" name="delivery" value="pickup" checked={delivery === "pickup"} onChange={() => setDelivery("pickup")} className="mt-1 size-4 accent-leaf-600" />
          <span><span className="block font-semibold text-ink">{t.pickup}</span><span className="text-sm text-muted">{shopAddress}</span></span>
        </label>
        <label className={option(delivery === "delivery")}>
          <input type="radio" name="delivery" value="delivery" checked={delivery === "delivery"} onChange={() => setDelivery("delivery")} className="mt-1 size-4 accent-leaf-600" />
          <span><span className="block font-semibold text-ink">{t.delivery}</span><span className="text-sm text-muted">{t.deliveryText}</span></span>
        </label>
        {delivery === "delivery" && (
          <label className="block pt-1">
            <span className={fieldLabel}>{t.address} {star}</span>
            <textarea name="address" required minLength={5} maxLength={500} rows={2} autoComplete="street-address" placeholder={t.addressPlaceholder} className={`${input} h-auto py-3`} />
          </label>
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold text-ink">{t.paymentTitle}</legend>
        {offered.map((m, i) => (
          <label key={m} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-[:checked]:border-leaf-500 has-[:checked]:bg-leaf-50">
            <input type="radio" name="payment_method" value={m} defaultChecked={i === 0} className="mt-1 size-4 accent-leaf-600" />
            <span>
              <span className="block font-semibold text-ink">
                {m === "lipa" ? t.lipa : t.bank}
                {paymentNames[m] && <span className="ml-2 rounded bg-leaf-50 px-1.5 py-0.5 text-xs font-bold text-leaf-700">{paymentNames[m]}</span>}
              </span>
              <span className="text-sm text-muted">{m === "lipa" ? t.lipaText : t.bankText}</span>
            </span>
          </label>
        ))}
        <p className={hint}>{t.payNote}</p>
      </fieldset>

      <label className="block">
        <span className={fieldLabel}>{t.notes}</span>
        <textarea name="notes" rows={2} maxLength={2000} placeholder={t.notesPlaceholder} className={`${input} h-auto py-3`} />
      </label>

      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <div className="flex items-center justify-between border-t border-line pt-4">
        <span className="font-semibold text-ink">{t.total}</span>
        <span className="text-2xl font-extrabold text-navy-700">{formatPrice(total)}</span>
      </div>

      {state && !state.ok && (
        <p ref={errorRef} role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{t.errors[state.error]}</p>
      )}

      <button type="submit" disabled={disabled || busy} className={`${primaryButton} w-full`}>
        {busy ? <><Spinner /> {t.placing}</> : t.place}
      </button>
      <p className="text-center text-xs text-muted">{t.privacy}</p>
    </form>
  );
}
