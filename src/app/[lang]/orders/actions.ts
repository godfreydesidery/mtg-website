"use server";

import { after } from "next/server";
import { refresh } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { orderReference, type PublicOrder } from "@/lib/shop";
import { paymentSubmittedMtg } from "@/lib/shop-emails";
import { emailSettings, sendEmail } from "@/lib/email";

export type PaymentRefState = { ok: true } | { ok: false; error: "short" | "generic" } | undefined;

const UUID = /^[0-9a-f-]{36}$/;

/** Saves the transaction ID the customer typed after paying, and tells MTG to check it. */
export async function submitPaymentReference(_prev: PaymentRefState, formData: FormData): Promise<PaymentRefState> {
  const token = String(formData.get("token") ?? "");
  const reference = String(formData.get("reference") ?? "").trim();
  if (reference.length < 4 || reference.length > 60) return { ok: false, error: "short" };
  if (!UUID.test(token) || !isSupabaseConfigured) return { ok: false, error: "generic" };

  const supabase = createPublicClient();
  const { data: id, error } = await supabase.rpc("submit_payment_reference", { p_token: token, p_reference: reference });
  if (error || typeof id !== "number") {
    console.error(`Could not save payment reference: ${error?.message ?? "order not found or already paid"}`);
    return { ok: false, error: "generic" };
  }

  after(async () => {
    const { data: order } = await supabase.rpc("get_shop_order", { p_token: token });
    if (order) await sendEmail(paymentSubmittedMtg({ ...(order as PublicOrder), token }, emailSettings.to), `payment notice for ${orderReference(id)}`);
  });

  refresh();
  return { ok: true };
}
