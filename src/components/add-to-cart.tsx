"use client";

import { useState } from "react";
import Link from "@/components/app-link";
import { cart, type CartLine } from "@/lib/cart-store";
import type { Dictionary, Locale } from "@/lib/i18n";
import { CartIcon } from "./icons";
import { QtyStepper } from "./qty-stepper";

/** Quantity + "Add to cart" on a product page, with a "View cart" link once added. */
export function AddToCart({ product, locale, t }: { product: Omit<CartLine, "qty">; locale: Locale; t: Dictionary["cart"] }) {
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <QtyStepper value={qty} onChange={setQty} labels={t} />
        <button
          type="button"
          onClick={() => {
            cart.add(product, qty);
            setAdded(true);
          }}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 bg-navy-700 px-6 font-bold text-white transition hover:bg-navy-800 active:scale-[0.98] sm:flex-none"
        >
          <CartIcon /> {t.add}
        </button>
      </div>
      <p role="status" className="mt-2 min-h-6 text-sm">
        {added && (
          <>
            <span className="font-semibold text-leaf-700">✓ {t.added}</span> ·{" "}
            <Link href={`/${locale}/cart`} className="font-semibold text-navy-600 hover:underline">{t.viewCart}</Link>
          </>
        )}
      </p>
    </div>
  );
}
