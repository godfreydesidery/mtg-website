"use server";

import { after } from "next/server";
import { getProducts } from "@/lib/catalog";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getPaymentSettings } from "@/lib/payment-settings";
import { checkCheckout, MAX_CART_LINES, orderReference, type CheckoutError, type PublicOrder } from "@/lib/shop";
import { orderPlacedCustomer, orderPlacedMtg } from "@/lib/shop-emails";
import { emailSettings, sendEmail } from "@/lib/email";

export type CartInfo = Record<string, { slug: string; name: string; price: number | null; image: string; available: boolean }>;

/** Current name, price and stock for the products in a cart (from the cached product list). */
export async function getCartInfo(ids: string[]): Promise<CartInfo> {
  const wanted = new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === "string").slice(0, MAX_CART_LINES));
  const products = await getProducts();
  const info: CartInfo = {};
  for (const p of products) {
    if (!wanted.has(p.id)) continue;
    info[p.id] = { slug: p.slug, name: p.name, price: p.price, image: p.images[0] ?? "", available: p.in_stock && p.price != null };
  }
  return info; // products missing here were hidden or deleted
}

export type CheckoutState = { ok: true; token: string } | { ok: false; error: CheckoutError } | undefined;

/** Places the order (priced by the database) and returns the token for its page. */
export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  if (String(formData.get("website") ?? "").trim()) return { ok: false, error: "generic" }; // bot
  if (!isSupabaseConfigured) return { ok: false, error: "notConfigured" };

  const checked = checkCheckout(formData);
  if ("error" in checked) return { ok: false, error: checked.error };
  const d = checked.data;

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .rpc("place_shop_order", {
      p_name: d.name,
      p_phone: d.phone,
      p_email: d.email,
      p_locale: d.locale,
      p_delivery: d.delivery,
      p_address: d.address,
      p_notes: d.notes,
      p_payment_method: d.paymentMethod,
      p_items: d.items,
    })
    .single<{ order_id: number; order_token: string; order_total: number }>();

  if (error || !data) {
    const message = error?.message ?? "no order returned";
    console.error(`Could not place order: ${message}`);
    if (message.includes("unavailable")) return { ok: false, error: "unavailable" };
    if (message.includes("too many requests")) return { ok: false, error: "rateLimit" };
    return { ok: false, error: "generic" };
  }

  const token = data.order_token;
  after(async () => {
    const [{ data: order }, settings] = await Promise.all([supabase.rpc("get_shop_order", { p_token: token }), getPaymentSettings()]);
    if (!order) return console.error(`Order ${orderReference(data.order_id)} saved but could not be read for its emails.`);
    const o = { ...(order as PublicOrder), token };
    await Promise.all([
      sendEmail(orderPlacedMtg(o, emailSettings.to), `MTG notice for ${orderReference(o.id)}`),
      sendEmail(orderPlacedCustomer(o, settings, emailSettings.to), `customer order email for ${orderReference(o.id)}`),
    ]);
  });

  return { ok: true, token };
}
