import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "./supabase/public";
import { isSupabaseConfigured } from "./supabase/env";
import { EMPTY_PAYMENT_SETTINGS, type PaymentSettings } from "./shop";

/** Lipa Number and bank details from /admin/settings. Cached; refreshed the moment the admin saves. */
export async function getPaymentSettings(): Promise<PaymentSettings> {
  "use cache";
  cacheTag("payment-settings");
  if (!isSupabaseConfigured) {
    cacheLife("hours");
    return EMPTY_PAYMENT_SETTINGS;
  }
  const { data, error } = await createPublicClient()
    .from("payment_settings")
    .select("lipa_number, lipa_name, lipa_note, bank_name, bank_account_name, bank_account_number, bank_branch")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) {
    console.error(`Could not load payment settings: ${error?.message ?? "row missing"}`);
    cacheLife("minutes");
    return EMPTY_PAYMENT_SETTINGS;
  }
  cacheLife("hours");
  return data;
}
