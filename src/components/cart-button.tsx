"use client";

import Link from "@/components/app-link";
import { cartCount, useCart } from "@/lib/cart-store";
import type { Locale } from "@/lib/i18n";
import { CartIcon } from "./icons";

/** Cart icon in the header, with the number of items. */
export function CartButton({ locale, label, className = "" }: { locale: Locale; label: string; className?: string }) {
  const count = cartCount(useCart());
  return (
    <Link
      href={`/${locale}/cart`}
      aria-label={count ? `${label}: ${count}` : label}
      className={`relative grid size-11 shrink-0 place-items-center rounded-lg border border-line text-ink hover:border-leaf-500 hover:text-leaf-700 ${className}`}
    >
      <CartIcon className="size-6" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-leaf-600 px-1 text-[11px] font-bold leading-none text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
