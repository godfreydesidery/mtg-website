import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin";
import { EMPTY_PAYMENT_SETTINGS, type PaymentSettings } from "@/lib/shop";
import { PasswordForm } from "./password-form";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const { supabase, email } = await requireAdmin();
  const { data, error } = await supabase
    .from("payment_settings")
    .select("lipa_number, lipa_name, lipa_note, bank_name, bank_account_name, bank_account_number, bank_branch")
    .eq("id", 1)
    .maybeSingle();

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-black text-ink">Payment details</h1>
        <p className="text-sm text-muted">
          Shown to customers after they place an order, and in their order email. Fill in at least one way to pay. Leave a section empty to hide it.
        </p>
      </div>
      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error.message}</p>}
      <SettingsForm settings={(data as PaymentSettings | null) ?? EMPTY_PAYMENT_SETTINGS} />

      <div className="mb-5 mt-10">
        <h2 className="text-2xl font-black text-ink">Password</h2>
        <p className="text-sm text-muted">Change the password you log in with{email && <> (<strong>{email}</strong>)</>}. Your other devices are logged out.</p>
      </div>
      <PasswordForm email={email} />
    </>
  );
}
