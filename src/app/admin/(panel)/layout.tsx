import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "@/components/app-link";
import { createSessionClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { signOut } from "../actions";

export const metadata: Metadata = { title: "Products" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 bg-navy-800 text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link href="/admin" className="text-lg font-black tracking-tight">
            MTG <span className="font-semibold text-leaf-100">Admin</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-sm font-semibold">
            <Link href="/admin" className="rounded-lg px-3 py-2 hover:bg-white/10">Products</Link>
            <Link href="/admin/categories" className="rounded-lg px-3 py-2 hover:bg-white/10">Categories</Link>
            <Link href="/admin/slides" className="rounded-lg px-3 py-2 hover:bg-white/10">Slides</Link>
            <Link href="/admin/orders" className="flex items-center gap-1.5 rounded-lg px-3 py-2 hover:bg-white/10">
              Orders
              <Suspense>
                <Count table="shop_orders" status="payment_submitted" label="payments to check" />
              </Suspense>
            </Link>
            <Link href="/admin/requests" className="flex items-center gap-1.5 rounded-lg px-3 py-2 hover:bg-white/10">
              Air cargo
              <Suspense>
                <Count table="mtg_cargo_requests" status="new" label="new requests" />
              </Suspense>
            </Link>
            <Link href="/admin/settings" className="rounded-lg px-3 py-2 hover:bg-white/10">Settings</Link>
            <Link href="/" target="_blank" className="rounded-lg px-3 py-2 hover:bg-white/10">View site</Link>
            <form action={signOut}>
              <button className="rounded-lg px-3 py-2 text-leaf-100 hover:bg-white/10">Log out</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}

/** How many rows need attention (payments to check, new air cargo requests), next to a menu link. Nothing when there are none. */
async function Count({ table, status, label }: { table: "shop_orders" | "mtg_cargo_requests"; status: string; label: string }) {
  if (!isSupabaseConfigured) return null;
  const supabase = await createSessionClient();
  const { count } = await supabase.from(table).select("id", { count: "exact", head: true }).eq("status", status);
  if (!count) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-leaf-500 px-1.5 text-[11px] font-bold leading-none text-white">
      <span className="sr-only">, {label}: </span>{count}
    </span>
  );
}
